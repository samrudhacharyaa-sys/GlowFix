import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'

const QRCodeBadge = ({ url, size = 200, onDownload, onCopy, onError }) => {
  const [svg, setSvg] = useState(null)
  const [loading, setLoading] = useState(true)
  const onErrorRef = useRef(onError)
  onErrorRef.current = onError

  useEffect(() => {
    const value = String(url || '').trim()
    if (!/^https?:\/\//i.test(value)) {
      setSvg(null)
      setLoading(false)
      return
    }
    setLoading(true)
    QRCode.toString(
      value,
      { type: 'svg', scale: 8, margin: 2, errorCorrectionLevel: 'M' },
      (error, result) => {
        if (!error && result) {
          setSvg(result)
        } else {
          setSvg(null)
          onErrorRef.current?.('The QR code could not be created. Check the website link and try again.')
        }
        setLoading(false)
      },
    )
  }, [url])

  const handleDownload = () => {
    if (!svg) return
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
    const objectUrl = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = objectUrl
    link.download = 'glowfix-qr-code.svg'
    link.rel = 'noopener'
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    link.remove()
    // Keep the blob alive for a moment so mobile browsers finish the download.
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1500)
    if (onDownload) onDownload()
  }

  const handleCopy = async () => {
    const value = String(url || '').trim()
    if (!value) return
    let copied = false
    if (navigator.clipboard?.writeText && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(value)
        copied = true
      } catch {
        copied = false
      }
    }
    if (!copied) {
      try {
        const area = document.createElement('textarea')
        area.value = value
        area.setAttribute('readonly', '')
        area.style.position = 'fixed'
        area.style.top = '-1000px'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.select()
        copied = document.execCommand('copy')
        area.remove()
      } catch {
        copied = false
      }
    }
    if (copied) {
      if (onCopy) onCopy()
    } else {
      onError?.(`Could not copy the link automatically. Copy it from the address below: ${value}`)
    }
  }

  if (loading) {
    return (
      <div className="qr-loading">
        <span />
        <span>{'Loading QR code…'}</span>
      </div>
    )
  }

  if (!svg) {
    return <p className="field-error">The QR code is not available. Check the website link.</p>
  }

  return (
    <div className="qr-badge-card">
      <svg
        className="qr-svg"
        style={{ width: size, height: size }}
        role="img"
        aria-label={`QR code for ${url}`}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <div className="qr-actions">
        <button
          type="button"
          className="btn btn-icon"
          onClick={handleDownload}
          title="Download QR Code"
          aria-label="Download QR Code"
        >
          <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3v12" />
            <path d="m7 11 5 5 5-5" />
            <path d="M5 21h14" />
          </svg>
        </button>
        <button
          type="button"
          className="btn btn-icon"
          onClick={handleCopy}
          title="Copy Website Link"
          aria-label="Copy Website Link"
        >
          <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <rect x={9} y={9} width={11} height={11} rx={2} ry={2} />
            <path d="M5 15V5a2 2 0 0 1 2-2h10" />
          </svg>
        </button>
      </div>
    </div>
  )
}

export default QRCodeBadge
