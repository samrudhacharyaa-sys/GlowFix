import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import {
  ArrowRight,
  CheckCircle2,
  FilePlus2,
  Info,
  MapPin,
  ScanLine,
  Send,
} from 'lucide-react'
import { usePrefs } from '../context/PrefsContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import { api } from '../lib/api.js'
import PageHeader from '../components/PageHeader.jsx'
import Field from '../components/Field.jsx'
import LocationPicker from '../components/LocationPicker.jsx'
import PhotoUploader from '../components/PhotoUploader.jsx'
import PoleScanner from '../components/PoleScanner.jsx'

export const CATEGORIES = [
  'Light not working',
  'Flickering light',
  'Dim or weak light',
  'Day burner (on in daylight)',
  'Damaged pole or fitting',
  'Other issue',
]

const EMPTY = {
  title: '',
  category: '',
  address: '',
  landmark: '',
  ward: '',
  street: '',
  poleNumber: '',
  description: '',
}

function validate(values) {
  const errors = {}
  if (values.title.trim().length < 4) errors.title = 'Add a short title for the fault.'
  if (!CATEGORIES.includes(values.category)) errors.category = 'Choose a fault type.'
  if (values.address.trim().length < 5) errors.address = 'Enter the street or area where the light is.'
  if (values.landmark.trim().length < 2) errors.landmark = 'Add a nearby landmark to help our crew.'
  if (values.street.trim().length > 120) errors.street = 'Keep the street name under 120 characters.'
  if (values.description.trim().length < 15) {
    errors.description = 'Describe the fault in at least 15 characters.'
  }
  return errors
}

export default function ReportFault() {
  const { t } = usePrefs()
  const { pushToast } = useToast()

  const [values, setValues] = useState(EMPTY)
  const [coordinates, setCoordinates] = useState(null)
  const [geoMessage, setGeoMessage] = useState('')
  const [locating, setLocating] = useState(false)
  const [photos, setPhotos] = useState([])
  const [photoError, setPhotoError] = useState('')
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState(null)
  const location = useLocation()
  const [scannerOpen, setScannerOpen] = useState(false)
  const [poleInfo, setPoleInfo] = useState(null)
  const [lookingUp, setLookingUp] = useState(false)
  const bootLookup = useRef(false)

  const update = (key) => (event) => {
    const { value } = event.target
    setValues((current) => ({ ...current, [key]: value }))
    setErrors((current) => ({ ...current, [key]: undefined }))
  }

  /* Confirms a scanned code against the pole register, then fills the form. */
  const lookupPole = useCallback(
    async (code, { quiet = false } = {}) => {
      const trimmed = String(code || '').trim()
      if (!trimmed) return null

      setLookingUp(true)
      try {
        const data = await api(`/public/poles/${encodeURIComponent(trimmed)}`)
        const pole = data.pole
        setPoleInfo(pole)
        setValues((current) => ({
          ...current,
          poleNumber: pole.code,
          ward: pole.ward || current.ward,
          street: pole.street || current.street,
          address: pole.address || current.address,
        }))
        if (pole.lat !== null && pole.lng !== null) {
          setCoordinates({ lat: pole.lat, lng: pole.lng })
        }
        if (!quiet) {
          const where = [pole.ward, pole.street].filter(Boolean).join(' · ')
          pushToast(
            `Pole ${pole.code} found${where ? ` — ${where}` : ''}. The location details are filled in.`,
          )
        }
        return pole
      } catch (error) {
        setPoleInfo(null)
        if (error.status === 404) {
          pushToast(
            'That QR code is not linked to a registered pole. Check the number printed on the pole, or enter it manually.',
            'error',
          )
        } else if (!quiet) {
          pushToast(error.message, 'error')
        }
        return null
      } finally {
        setLookingUp(false)
      }
    },
    [pushToast],
  )

  const handleScannedCode = useCallback(
    (code) => {
      setScannerOpen(false)
      lookupPole(code)
    },
    [lookupPole],
  )

  const handlePoleBlur = () => {
    const code = values.poleNumber.trim()
    if (!code || code === poleInfo?.code) return
    lookupPole(code, { quiet: true })
  }

  /* A pole sticker can also open /report?pole=… with the phone camera app. */
  useEffect(() => {
    const code = new URLSearchParams(location.search).get('pole')
    if (!code || bootLookup.current) return
    bootLookup.current = true
    lookupPole(code)
  }, [location.search, lookupPole])

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoMessage('This browser cannot share a location. The report still works without it.')
      return
    }

    setLocating(true)
    setGeoMessage('')
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoordinates({
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
        })
        setLocating(false)
        pushToast('Location captured with your report.')
      },
      () => {
        setLocating(false)
        setGeoMessage('We could not read your location. Your street address is enough.')
        pushToast('Location permission was denied. Tap the map or type the address instead.', 'error')
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  const reset = () => {
    setPoleInfo(null)
    setValues(EMPTY)
    setCoordinates(null)
    setGeoMessage('')
    setPhotos([])
    setPhotoError('')
    setErrors({})
    setMessage('')
    setResult(null)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const found = validate(values)
    if (Object.keys(found).length) {
      setErrors(found)
      setMessage('')
      return
    }

    setSubmitting(true)
    setMessage('')
    try {
      const form = new FormData()
      Object.entries(values).forEach(([key, value]) => form.append(key, value.trim()))
      if (coordinates) {
        form.append('lat', String(coordinates.lat))
        form.append('lng', String(coordinates.lng))
      }
      photos.forEach((file) => form.append('photos', file))

      const data = await api('/complaints', { method: 'POST', form })
      setResult(data.complaint)
      pushToast(data.message || t('report.successTitle'))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (error) {
      setMessage(error.message)
      setErrors(error.errors || {})
    } finally {
      setSubmitting(false)
    }
  }

  if (result) {
    return (
      <div className="detail-hero" style={{ textAlign: 'center', padding: '48px 24px' }}>
        <span className="stat-icon" style={{ margin: '0 auto 16px', width: 56, height: 56 }}>
          <CheckCircle2 size={28} />
        </span>
        <h1>{t('report.successTitle')}</h1>
        <p className="page-sub" style={{ margin: '10px auto 8px' }}>
          {t('report.successText', { reference: result.reference })}
        </p>
        <p className="ref" style={{ marginBottom: 24 }}>
          {result.reference}
        </p>
        <div className="hero-cta" style={{ justifyContent: 'center', marginTop: 0 }}>
          <Link to={`/complaints/${result.id}`} className="btn btn-primary">
            {t('report.viewComplaint')}
            <ArrowRight size={16} />
          </Link>
          <button type="button" className="btn btn-outline" onClick={reset}>
            <FilePlus2 size={16} />
            {t('report.another')}
          </button>
        </div>
      </div>
    )
  }

  return (
    <>
      <PageHeader
        title={t('report.title')}
        subtitle={t('report.subtitle')}
        eyebrow={t('report.requiredNote')}
      />

      {message && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 18 }}>
          {message}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <section className="card">
          <div className="detail-section">
            <h2>{t('report.sectionFault')}</h2>
            <div className="form-grid">
              <div className="span-2">
                <Field
                  label={t('report.titleLabel')}
                  htmlFor="report-title"
                  error={errors.title}
                  required
                >
                  <input
                    id="report-title"
                    className={`input${errors.title ? ' has-error' : ''}`}
                    placeholder={t('report.titlePlaceholder')}
                    maxLength={90}
                    value={values.title}
                    onChange={update('title')}
                  />
                </Field>
              </div>

              <Field
                label={t('report.categoryLabel')}
                htmlFor="report-category"
                error={errors.category}
                required
              >
                <select
                  id="report-category"
                  className={`select${errors.category ? ' has-error' : ''}`}
                  value={values.category}
                  onChange={update('category')}
                >
                  <option value="">{t('report.categoryPlaceholder')}</option>
                  {CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {t(`category.${category}`)}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label={t('report.wardLabel')} htmlFor="report-ward" error={errors.ward}>
                <input
                  id="report-ward"
                  className={`input${errors.ward ? ' has-error' : ''}`}
                  placeholder={t('report.wardPlaceholder')}
                  maxLength={60}
                  value={values.ward}
                  onChange={update('ward')}
                />
              </Field>

              <div className="span-2">
                <Field
                  label={t('report.descriptionLabel')}
                  htmlFor="report-description"
                  error={errors.description}
                  hint={t('report.charCount', { count: values.description.length })}
                  required
                >
                  <textarea
                    id="report-description"
                    className={`textarea${errors.description ? ' has-error' : ''}`}
                    placeholder={t('report.descriptionPlaceholder')}
                    maxLength={600}
                    value={values.description}
                    onChange={update('description')}
                  />
                </Field>
              </div>
            </div>
          </div>

          <div className="detail-section">
            <h2>{t('report.sectionLocation')}</h2>
            <div className="form-grid">
              <div className="span-2">
                <Field
                  label={t('report.addressLabel')}
                  htmlFor="report-address"
                  error={errors.address}
                  required
                >
                  <input
                    id="report-address"
                    className={`input${errors.address ? ' has-error' : ''}`}
                    placeholder={t('report.addressPlaceholder')}
                    maxLength={180}
                    value={values.address}
                    onChange={update('address')}
                  />
                </Field>
              </div>

              <div className="span-2">
                <Field
                  label={t('report.streetLabel')}
                  htmlFor="report-street"
                  error={errors.street}
                  hint="Optional. The street or road the pole stands on."
                >
                  <input
                    id="report-street"
                    className={`input${errors.street ? ' has-error' : ''}`}
                    placeholder={t('report.streetPlaceholder')}
                    maxLength={120}
                    value={values.street}
                    onChange={update('street')}
                  />
                </Field>
              </div>

              <div className="span-2">
                <Field
                  label="Pole number"
                  htmlFor="report-pole"
                  error={errors.poleNumber}
                  hint="Scan the sticker on the pole to fill in the location, or type the number painted on it."
                >
                  <div className="pole-input-row">
                    <input
                      id="report-pole"
                      className={`input${errors.poleNumber ? ' has-error' : ''}`}
                      placeholder="e.g. IN-80-0412"
                      maxLength={30}
                      value={values.poleNumber}
                      onChange={update('poleNumber')}
                      onBlur={handlePoleBlur}
                    />
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => setScannerOpen(true)}
                      disabled={lookingUp}
                    >
                      <ScanLine size={16} />
                      {lookingUp ? 'Checking pole…' : 'Scan QR code'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => lookupPole(values.poleNumber)}
                      disabled={lookingUp || !values.poleNumber.trim()}
                    >
                      Look up
                    </button>
                  </div>
                  {poleInfo && (
                    <span className="pole-lookup-note">
                      Registered pole {poleInfo.code}
                      {[poleInfo.ward, poleInfo.street, poleInfo.address]
                        .filter(Boolean)
                        .length
                        ? ` · ${[poleInfo.ward, poleInfo.street, poleInfo.address].filter(Boolean).join(' · ')}`
                        : ''}
                    </span>
                  )}
                </Field>
              </div>

              <div className="span-2">
                <Field
                  label={t('report.landmarkLabel')}
                  htmlFor="report-landmark"
                  error={errors.landmark}
                  required
                >
                  <input
                    id="report-landmark"
                    className={`input${errors.landmark ? ' has-error' : ''}`}
                    placeholder={t('report.landmarkPlaceholder')}
                    maxLength={120}
                    value={values.landmark}
                    onChange={update('landmark')}
                  />
                </Field>
              </div>

              <div className="span-2">
                <div className="geo-row">
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={useMyLocation}
                    disabled={locating}
                  >
                    <MapPin size={15} />
                    {locating ? 'Reading your location…' : 'Use my current location'}
                  </button>
                  {coordinates && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setCoordinates(null)}
                    >
                      Remove pin
                    </button>
                  )}
                  <span className="geo-note">
                    {coordinates
                      ? `GPS location attached: ${coordinates.lat.toFixed(5)}, ${coordinates.lng.toFixed(5)}`
                      : geoMessage || 'Optional. The map pin helps the crew reach the pole.'}
                  </span>
                </div>
              </div>

              <div className="span-2">
                <Field
                  label={t('report.mapLabel')}
                  htmlFor="report-map"
                  hint={t('report.mapHint')}
                >
                  <div id="report-map">
                    <LocationPicker value={coordinates} onChange={setCoordinates} />
                  </div>
                </Field>
              </div>
            </div>
          </div>

          <div className="detail-section">
            <h2>{t('report.sectionPhotos')}</h2>
            <PhotoUploader
              files={photos}
              onChange={(next) => {
                setPhotos(next)
                setPhotoError('')
              }}
              error={photoError}
              onError={(text) => {
                setPhotoError(text)
                pushToast(text, 'error')
              }}
            />
          </div>

          <div className="detail-section">
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? t('report.submitting') : t('report.submit')}
                {!submitting && <Send size={16} />}
              </button>
              <span className="auth-note">
                <Info size={14} aria-hidden="true" />
                {t('report.requiredNote')}
              </span>
            </div>
          </div>
        </section>
      </form>

      {scannerOpen && (
        <PoleScanner onClose={() => setScannerOpen(false)} onDetected={handleScannedCode} />
      )}
    </>
  )
}
