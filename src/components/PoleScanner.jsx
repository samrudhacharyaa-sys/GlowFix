import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { AlertTriangle, Camera, Keyboard, Loader2, ScanLine, X } from 'lucide-react'
import { parsePoleCode } from '../lib/poleCode.js'

/* Real QR detection with the device camera: every decoded frame is read by
   jsQR, and the pole code is verified against the server before it fills the
   complaint form. No fake preview and no static placeholder. */
const FRAME_INTERVAL_MS = 220
const MAX_DECODE_WIDTH = 480

function cameraErrorMessage(error) {
  if (typeof window !== 'undefined' && !window.isSecureContext) {
    return 'The camera only works over HTTPS. Open https://glowfix.com, or type the pole number below.'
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

export default function PoleScanner({ onClose, onDetected }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const [status, setStatus] = useState('starting')
  const [message, setMessage] = useState('Starting the camera…')
  const [detail, setDetail] = useState('')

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
      const result = jsQR(image.data, image.width, image.height, {
        inversionAttempts: 'attemptBoth',
      })
      if (!result?.data) return

      const code = parsePoleCode(result.data)
      if (!code) {
        if (time - lastInvalid > 2200) {
          lastInvalid = time
          setStatus('invalid')
          setDetail(result.data.slice(0, 80))
          setMessage(
            'That QR code is not a GlowFix pole code. Try the sticker on the pole, or type the pole number below.',
          )
        }
        return
      }

      found = true
      setStatus('found')
      setMessage(`Pole ${code} found. Filling in the report…`)
      stopCamera()
      onDetected(code)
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
  }, [onDetected])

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

          {(status === 'found' || status === 'invalid') && (
            <div className="scanner-overlay">
              <Camera size={22} aria-hidden="true" />
              <span>{status === 'found' ? message : 'Reading the QR code…'}</span>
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

        <p className="scanner-help">
          <Keyboard size={14} aria-hidden="true" /> No camera or permission? Close this and type the
          pole number — manual entry always works.
        </p>

        <div className="scanner-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}
