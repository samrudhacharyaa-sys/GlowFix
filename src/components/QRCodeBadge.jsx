import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

const QRCodeBadge = ({ url, size = 200, onDownload, onCopy }) => {
  const [svg, setSvg] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!url) {
      setLoading(false)
      return
    }
    QRCode.toString(url, { scale: 8, mimeType: 'image/svg+xml' }, (err, result) => {
      if (!err && result) {
        setSvg(result)
      }
      setLoading(false)
    })
  }, [url])

  const handleDownload = () => {
    if (!svg) return
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'glowfix-qr-code.svg'
    a.click()
    URL.revokeObjectURL(url)
    if (onDownload) onDownload()
  }

  const handleCopy = async () => {
    if (!svg) return
    // For copy, we'll copy the URL instead since SVG may have complex paths
    await navigator.clipboard.writeText(url)
    if (onCopy) onCopy()
  }

  if (loading || !svg) {
    return (
      <div className="qr-loading">
        <span />
        <span>{'Loading QR code…'}</span>
      </div>
    )
  }

  return (
    <div className="qr-badge-card">
      <svg className="qr-svg" dangerouslySetInnerHTML={{ __html: svg }} />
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