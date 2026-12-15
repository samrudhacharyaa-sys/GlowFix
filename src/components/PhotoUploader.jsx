import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, ImagePlus, Loader2, Upload, X } from 'lucide-react'
import { usePrefs } from '../context/PrefsContext.jsx'
import { api } from '../lib/api.js'

const MAX_FILES = 3
const MAX_BYTES = 5 * 1024 * 1024
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp']

const EMPTY_STATE = { status: 'idle', message: '' }

export default function PhotoUploader({ files, onChange, error, onError }) {
  const { t } = usePrefs()
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [state, setState] = useState(EMPTY_STATE)
  const [previews, setPreviews] = useState([])

  const verifying = state.status === 'verifying'

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file))
    setPreviews(urls)
    return () => urls.forEach((url) => URL.revokeObjectURL(url))
  }, [files])

  const handleFiles = async (incoming) => {
    if (!incoming.length || verifying) return

    const file = incoming[0]
    const room = MAX_FILES - files.length

    if (room <= 0) {
      onError?.(t('report.maxPhotos'))
      return
    }
    if (!ALLOWED.includes(file.type)) {
      onError?.(t('report.photoType'))
      return
    }
    if (file.size > MAX_BYTES) {
      onError?.(t('report.photoTooLarge'))
      return
    }

    onError?.('')
    setState({ status: 'verifying', message: t('report.verifyingImage') })

    try {
      const form = new FormData()
      form.append('photo', file)
      const result = await api('/public/verify-image', { method: 'POST', form })

      if (result?.verified) {
        setState({ status: 'verified', message: t('report.imageVerified') })
        onChange([...files, file])
      } else {
        setState({ status: 'rejected', message: t('report.noStreetlightDetected') })
      }
    } catch (requestError) {
      setState({
        status: 'error',
        message: requestError?.message || t('report.verificationFailed'),
      })
    }
  }

  const removeAt = (index) => {
    onChange(files.filter((_, position) => position !== index))
    setState(EMPTY_STATE)
  }

  const openPicker = () => inputRef.current?.click()

  return (
    <div className="uploader">
      <div
        className={`upload-zone${dragging ? ' is-dragging' : ''}${verifying ? ' is-busy' : ''}`}
        role="button"
        tabIndex={0}
        onClick={openPicker}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            openPicker()
          }
        }}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          handleFiles(Array.from(event.dataTransfer.files || []))
        }}
      >
        <span className="upload-icon" aria-hidden="true">
          {verifying ? <Loader2 size={18} className="spin" /> : <Upload size={18} />}
        </span>
        <strong>{verifying ? t('report.verifyingImage') : t('report.dropPhotos')}</strong>
        <span>{t('report.dropSub')}</span>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          disabled={verifying}
          onChange={(event) => {
            handleFiles(Array.from(event.target.files || []))
            event.target.value = ''
          }}
        />
      </div>

      {state.status !== 'idle' && (
        <p
          className={`upload-status upload-status--${state.status}`}
          role="status"
          aria-live="polite"
        >
          <span aria-hidden="true">
            {state.status === 'verifying' ? (
              <Loader2 size={15} className="spin" />
            ) : state.status === 'verified' ? (
              <CheckCircle2 size={15} />
            ) : (
              <AlertTriangle size={15} />
            )}
          </span>
          {state.message}
        </p>
      )}

      {files.length > 0 && (
        <ul className="upload-previews">
          {files.map((file, index) => (
            <li className="upload-thumb" key={`${file.name}-${index}`}>
              <img src={previews[index]} alt={file.name} />
              <button
                type="button"
                onClick={() => removeAt(index)}
                aria-label={t('report.removePhoto')}
                title={t('report.removePhoto')}
              >
                <X size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="field-hint upload-hint">
        <ImagePlus size={13} aria-hidden="true" />
        {t('report.photoCount', { count: files.length })} · {t('report.photosHint')}
      </p>

      {error && (
        <span className="field-error" role="alert">
          {error}
        </span>
      )}
    </div>
  )
}
