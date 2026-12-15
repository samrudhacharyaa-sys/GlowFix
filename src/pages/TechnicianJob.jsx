import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, Camera, MapPin, Phone, Wrench } from 'lucide-react'
import { api, assetUrl } from '../lib/api.js'
import { useToast } from '../context/ToastContext.jsx'
import { formatDate, formatDateTime } from '../lib/format.js'
import StatusBadge from '../components/StatusBadge.jsx'
import Timeline from '../components/Timeline.jsx'
import EmptyState from '../components/EmptyState.jsx'
import Spinner from '../components/Spinner.jsx'

export default function TechnicianJob() {
  const { id } = useParams()
  const { pushToast } = useToast()

  const [complaint, setComplaint] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [progress, setProgress] = useState(0)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api(`/technician/jobs/${id}`)
      setComplaint(data.complaint)
      setProgress(data.complaint.repair?.progress || 0)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  const saveProgress = async (event) => {
    event.preventDefault()
    setBusy('progress')
    try {
      const data = await api(`/technician/jobs/${id}/progress`, {
        method: 'PATCH',
        body: { progress },
      })
      setComplaint(data.complaint)
      setNote('')
      pushToast(data.message)
    } catch (requestError) {
      pushToast(requestError.message, 'error')
    } finally {
      setBusy('')
    }
  }

  const addPhotos = async (event) => {
    const files = Array.from(event.target.files || [])
    if (!files.length) return
    const form = new FormData()
    files.forEach((file) => form.append('photos', file))
    setBusy('photos')
    try {
      const data = await api(`/technician/jobs/${id}/photos`, { method: 'POST', form })
      setComplaint(data.complaint)
      pushToast(data.message)
    } catch (requestError) {
      pushToast(requestError.message, 'error')
    } finally {
      setBusy('')
      event.target.value = ''
    }
  }

  if (loading) return <Spinner />

  if (error || !complaint) {
    return (
      <EmptyState
        title="Job unavailable"
        text={error || 'This job is not assigned to you.'}
        action={
          <Link to="/technician" className="btn btn-primary btn-sm">
            <ArrowLeft size={15} /> My jobs
          </Link>
        }
      />
    )
  }

  return (
    <>
      <Link to="/technician" className="btn btn-ghost btn-sm" style={{ marginBottom: 14 }}>
        <ArrowLeft size={15} /> My jobs
      </Link>

      <header className="tech-head tech-head-row">
        <div>
          <span className="eyebrow">
            {complaint.reference} · reported {formatDate(complaint.createdAt)}
          </span>
          <h1>{complaint.title}</h1>
          <p>
            <MapPin size={13} aria-hidden="true" /> {complaint.location?.address}
            {complaint.poleNumber ? ` · Pole ${complaint.poleNumber}` : ''}
          </p>
        </div>
        <StatusBadge status={complaint.status} />
      </header>

      <div className="detail-grid">
        <div className="dash-col">
          <section className="card">
            <div className="detail-section">
              <h2>Fault details</h2>
              <p className="body-text">{complaint.description}</p>
              <dl className="info-list" style={{ marginTop: 12 }}>
                <div>
                  <dt>
                    <Wrench size={11} aria-hidden="true" /> Type
                  </dt>
                  <dd>{complaint.category}</dd>
                </div>
                <div>
                  <dt>Citizen</dt>
                  <dd>{complaint.citizenName}</dd>
                </div>
                {complaint.citizenPhone && (
                  <div>
                    <dt>
                      <Phone size={11} aria-hidden="true" /> Contact
                    </dt>
                    <dd>{complaint.citizenPhone}</dd>
                  </div>
                )}
                <div>
                  <dt>Target repair date</dt>
                  <dd>
                    {complaint.targetRepairDate
                      ? formatDate(complaint.targetRepairDate)
                      : 'Not set'}
                  </dd>
                </div>
              </dl>
            </div>

            {complaint.photos?.length > 0 && (
              <div className="detail-section">
                <h2>Citizen photos</h2>
                <div className="photo-grid">
                  {complaint.photos.map((photo) => (
                    <a key={photo} href={assetUrl(photo)} target="_blank" rel="noreferrer">
                      <img src={assetUrl(photo)} alt={complaint.title} loading="lazy" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div className="detail-section">
              <h2>Progress history</h2>
              <Timeline history={complaint.statusHistory} />
            </div>
          </section>
        </div>

        <div className="dash-col">
          <section className="card">
            <div className="detail-section">
              <h2>Update progress</h2>
              <p className="card-sub" style={{ marginBottom: 14 }}>
                The citizen sees this update on their tracking page.
              </p>

              <form className="adm-form" onSubmit={saveProgress}>
                <label>
                  <span>Progress · {progress}%</span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={progress}
                    onChange={(event) => setProgress(Number(event.target.value))}
                  />
                </label>

                <label>
                  <span>What did you do on site?</span>
                  <input
                    className="input"
                    maxLength={500}
                    placeholder="Lamp replaced, circuit tested"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                  />
                </label>

                <button type="submit" className="btn btn-primary btn-block" disabled={busy === 'progress'}>
                  {busy === 'progress' ? 'Saving…' : 'Save progress'}
                </button>
              </form>
            </div>

            <div className="detail-section">
              <h2>
                <Camera size={16} aria-hidden="true" /> Completion photos
              </h2>

              {complaint.repair?.photos?.length ? (
                <div className="photo-grid">
                  {complaint.repair.photos.map((photo) => (
                    <a key={photo} href={assetUrl(photo)} target="_blank" rel="noreferrer">
                      <img src={assetUrl(photo)} alt="Repair completion" loading="lazy" />
                    </a>
                  ))}
                </div>
              ) : (
                <p className="muted">No photos uploaded yet.</p>
              )}

              <label className="adm-upload">
                <Camera size={15} aria-hidden="true" />
                {busy === 'photos' ? 'Uploading…' : 'Upload a photo'}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={addPhotos}
                  disabled={busy === 'photos'}
                />
              </label>
            </div>

            <div className="detail-section">
              <h2>Repair record</h2>
              <dl className="info-list">
                <div>
                  <dt>Recorded cost</dt>
                  <dd>
                    {complaint.repair?.cost !== null && complaint.repair?.cost !== undefined
                      ? `₹${complaint.repair.cost}`
                      : 'Not recorded'}
                  </dd>
                </div>
                <div>
                  <dt>Parts used</dt>
                  <dd>{complaint.repair?.partsUsed || 'Not recorded'}</dd>
                </div>
                <div>
                  <dt>Last update</dt>
                  <dd>{formatDateTime(complaint.updatedAt)}</dd>
                </div>
              </dl>
            </div>
          </section>
        </div>
      </div>
    </>
  )
}
