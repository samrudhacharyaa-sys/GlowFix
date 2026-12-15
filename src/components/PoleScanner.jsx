import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { AlertTriangle, Camera, ExternalLink, Keyboard, Loader2, ScanLine, X } from 'lucide-react'
import { parseQrPayload } from '../lib/poleCode.js'
import { PUBLIC_APP_URL } from '../lib/appUrl.js'

/* Real QR detection with the device camera: every decoded frame is read by
   jsQR. A valid GlowFix code stops the camera and shows the extracted link, so
   the citizen can open it with the Open link button (or fill the form in place
   with "Use this pole"). Invalid codes show a clear message and keep scanning. */
const FRAME_INTERVAL_MS = 220
const MAX_DECODE_WIDTH = 480

function cameraErrorMessage(error) {
  if (typeof window !== 'undefined' && !window.isSecureContext) {
    return `The camera only works over HTTPS. Open ${PUBLIC_APP_URL}, or type the pole number below.`
  }
  switch (error?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Camera permission was denied. Allow camera access for this site, then try again — or type the pole number below.'
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No camera was found on this device. Type the pole number below instead.'
    case 'NotReadableError':
      return 'The camera is already in use by another app. Close it and try again, or type the pole number below.'
    default:
      return 'The camera could not be started. Type the pole number below instead.'
  }
}

function invalidMessage(parsed) {
  switch (parsed?.reason) {
    case 'other_site':
      return 'This QR code opens a different website. It is not a GlowFix code.'
    case 'bad_url':
      return 'That QR code is not a valid link. Use the sticker on the pole, or type the pole number below.'
    case 'too_long':
      return 'That QR code is too long to be a GlowFix code. Try the sticker on the pole.'
    default:
      return 'That QR code is not a GlowFix code. Try the sticker on the pole, or type the pole number below.'
  }
}

export default function PoleScanner({ onClose, onDetected }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const [status, setStatus] = useState('starting')
  const [message, setMessage] = useState('Starting the camera…')
  const [detail, setDetail] = useState('')
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    let frame = 0
    let lastScan = 0
    let lastInvalid = 0
    let found = false

    const stopCamera = () => {
      cancelAnimationFrame(frame)
      const stream = streamRef.current
      streamRef.current = null
      stream?.getTracks().forEach((track) => track.stop())
      if (videoRef.current) videoRef.current.srcObject = null
    }

    const tick = (time) => {
      if (cancelled || found) return
      frame = requestAnimationFrame(tick)
      if (time - lastScan < FRAME_INTERVAL_MS) return
      lastScan = time

      const video = videoRef.current
      const canvas = canvasRef.current
      if (!video || !canvas || video.readyState < 2) return

      const width = video.videoWidth
      const height = video.videoHeight
      if (!width || !height) return

      const scale = Math.min(1, MAX_DECODE_WIDTH / width)
      canvas.width = Math.round(width * scale)
      canvas.height = Math.round(height * scale)
      const context = canvas.getContext('2d', { willReadFrequently: true })
      if (!context) return
      context.drawImage(video, 0, 0, canvas.width, canvas.height)
      const image = context.getImageData(0, 0, canvas.width, canvas.height)
      const decoded = jsQR(image.data, image.width, image.height, {
        inversionAttempts: 'attemptBoth',
      })
      if (!decoded?.data) return

      const parsed = parseQrPayload(decoded.data)
      if (!parsed.valid) {
        if (time - lastInvalid > 2200) {
          lastInvalid = time
          setStatus('invalid')
          setDetail(decoded.data.slice(0, 80))
          setMessage(invalidMessage(parsed))
        }
        return
      }

      found = true
      stopCamera()
      setDetail('')
      setResult(parsed)
      setStatus('found')
      setMessage(
        parsed.poleCode
          ? `Pole ${parsed.poleCode} found. Tap “Open link” to open it, or “Use this pole” to fill the form.`
          : 'GlowFix link found. Tap “Open link” to open the website.',
      )
    }

    const start = async () => {
      if (!window.isSecureContext) {
        setStatus('error')
        setMessage(cameraErrorMessage())
        return
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('error')
        setMessage('This browser cannot use a camera. Type the pole number below instead.')
        return
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        })
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        streamRef.current = stream
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => {})
        setStatus('scanning')
        setMessage('Point the camera at the QR sticker on the pole.')
        frame = requestAnimationFrame(tick)
      } catch (error) {
        if (cancelled) return
        setStatus('error')
        setMessage(cameraErrorMessage(error))
        setDetail(error?.message || '')
      }
    }

    start()
    return () => {
      cancelled = true
      stopCamera()
    }
  }, [attempt, onDetected])

  const scanAgain = () => {
    setResult(null)
    setDetail('')
    setStatus('starting')
    setMessage('Starting the camera…')
    setAttempt((value) => value + 1)
  }

  /* Re-checks the extracted link, then navigates to it. */
  const openScannedLink = () => {
    if (!result?.url) return
    const checked = parseQrPayload(result.url)
    if (!checked.valid) {
      setStatus('invalid')
      setResult(null)
      setDetail(result.url.slice(0, 80))
      setMessage(invalidMessage(checked))
      return
    }
    window.location.assign(checked.url)
  }

  const useDetectedPole = () => {
    if (!result?.poleCode) return
    onDetected?.(result.poleCode)
  }

  const isLink = status === 'found' && Boolean(result?.url)

  return (
    <div
      className="scanner-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className="scanner-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Scan a streetlight pole QR code"
      >
        <div className="scanner-head">
          <div>
            <span className="pill">
              <ScanLine size={13} aria-hidden="true" /> Pole QR scanner
            </span>
            <h2>Scan the sticker on the pole</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close scanner">
            <X size={16} />
          </button>
        </div>

        <div className={`scanner-video${status === 'error' ? ' is-error' : ''}`}>
          {/* The live camera feed the QR detection reads. */}
          <video ref={videoRef} className="scanner-camera" muted playsInline />
          <canvas ref={canvasRef} hidden />

          {status === 'starting' && (
            <div className="scanner-overlay">
              <Loader2 size={22} className="spin" aria-hidden="true" />
              <span>Starting the camera…</span>
            </div>
          )}

          {status === 'scanning' && (
            <div className="scanner-frame" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </div>
          )}

          {status === 'found' && (
            <div className="scanner-overlay">
              <Camera size={22} aria-hidden="true" />
              <span>QR code read</span>
            </div>
          )}

          {status === 'invalid' && (
            <div className="scanner-overlay scanner-overlay--error">
              <AlertTriangle size={22} aria-hidden="true" />
              <span>Not a GlowFix QR code — keep scanning</span>
            </div>
          )}

          {status === 'error' && (
            <div className="scanner-overlay scanner-overlay--error">
              <AlertTriangle size={22} aria-hidden="true" />
              <span>{message}</span>
            </div>
          )}
        </div>

        <p className={`scanner-status scanner-status--${status}`} role="status" aria-live="polite">
          {status === 'scanning' ? message : status === 'starting' ? 'Requesting camera permission…' : message}
        </p>

        {status === 'invalid' && detail && (
          <p className="scanner-detail">This code reads “{detail}”.</p>
        )}
        {status === 'error' && detail && <p className="scanner-detail">{detail}</p>}

        {isLink && (
          <div className="scanner-result">
            <span className="scanner-result-label">
              {result.poleCode ? `Pole ${result.poleCode}` : 'GlowFix website'}
            </span>
            <code className="scanner-result-url">{result.url}</code>
          </div>
        )}

        <p className="scanner-help">
          <Keyboard size={14} aria-hidden="true" /> No camera or permission? Close this and type the
          pole number — manual entry always works.
        </p>

        <div className="scanner-actions">
          {isLink && (
            <button type="button" className="btn btn-primary" onClick={openScannedLink}>
              <ExternalLink size={15} /> Open link
            </button>
          )}
          {isLink && result.poleCode && (
            <button type="button" className="btn btn-outline" onClick={useDetectedPole}>
              Use this pole
            </button>
          )}
          {isLink && (
            <button type="button" className="btn btn-ghost" onClick={scanAgain}>
              Scan again
            </button>
          )}
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}
