import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import {
  ArrowLeft,
  BadgeCheck,
  Camera,
  CopyX,
  FileClock,
  Mail,
  MapPin,
  Phone,
  ShieldX,
  Trash2,
  UserCog,
  Wrench,
} from 'lucide-react'
import { api, assetUrl } from '../lib/api.js'
import { useToast } from '../context/ToastContext.jsx'
import { formatDate, formatDateTime } from '../lib/format.js'
import StatusBadge from '../components/StatusBadge.jsx'
import Timeline from '../components/Timeline.jsx'
import FaultMap, { toMapPoints } from '../components/FaultMap.jsx'
import EmptyState from '../components/EmptyState.jsx'
import Spinner from '../components/Spinner.jsx'

const PRIORITIES = ['Low', 'Medium', 'High', 'Critical']
const STATUSES = ['Pending', 'In Progress', 'Resolved']

const REVIEW_LABEL = {
  pending: 'Awaiting review',
  verified: 'Verified',
  rejected: 'Rejected',
  duplicate: 'Duplicate',
}

const AUDIT_LABEL = {
  'complaint.verified': 'Verified the report',
  'complaint.rejected': 'Rejected the report',
  'complaint.duplicate': 'Marked as duplicate',
  'complaint.assignment': 'Changed the assignment',
  'complaint.progress': 'Updated repair progress',
  'complaint.repair-record': 'Recorded repair cost',
  'complaint.repair-photo': 'Uploaded completion photos',
  'complaint.internal-note': 'Added an internal note',
  'complaint.status': 'Changed the public status',
}

export default function AdminComplaintDetails() {
  const { id } = useParams()
  const { pushToast } = useToast()
  const navigate = useNavigate()

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')

  const [reason, setReason] = useState('')
  const [assign, setAssign] = useState({
    crewId: '',
    technicianId: '',
    priority: 'Medium',
    targetRepairDate: '',
    note: '',
  })
  const [progressForm, setProgressForm] = useState({ progress: 0, note: '' })
  const [repair, setRepair] = useState({ cost: '', partsUsed: '', notes: '' })
  const [statusForm, setStatusForm] = useState({ status: 'Pending', note: '' })
  const [note, setNote] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setData(await api(`/admin/complaints/${id}`))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  const refresh = useCallback(async () => {
    try {
      setData(await api(`/admin/complaints/${id}`))
    } catch (requestError) {
      pushToast(requestError.message, 'error')
    }
  }, [id, pushToast])

  const complaint = data?.complaint

  useEffect(() => {
    if (!complaint) return
    setAssign({
      crewId: complaint.assignment?.crewId || '',
      technicianId: complaint.assignment?.technicianId || '',
      priority: complaint.priority || 'Medium',
      targetRepairDate: complaint.targetRepairDate || '',
      note: '',
    })
    setProgressForm({ progress: complaint.repair?.progress || 0, note: '' })
    setStatusForm({ status: complaint.status, note: '' })
    setRepair({
      cost: complaint.repair?.cost ?? '',
      partsUsed: complaint.repair?.partsUsed || '',
      notes: complaint.repair?.notes || '',
    })
  }, [complaint?.id])

  const run = async (key, action, success) => {
    setBusy(key)
    try {
      const result = await action()
      pushToast(result?.message || success)
      await refresh()
    } catch (requestError) {
      pushToast(requestError.message, 'error')
    } finally {
      setBusy('')
    }
  }

  const decide = (decision) =>
    run(
      decision,
      () =>
        api(`/admin/complaints/${id}/review`, {
          method: 'PATCH',
          body: { decision, reason },
        }),
      'Review saved',
    ).then(() => setReason(''))

  const saveAssignment = (event) => {
    event.preventDefault()
    run(
      'assign',
      () => api(`/admin/complaints/${id}/assignment`, { method: 'PATCH', body: assign }),
      'Assignment updated',
    )
  }

  const saveProgress = (event) => {
    event.preventDefault()
    run(
      'progress',
      () =>
        api(`/admin/complaints/${id}/progress`, {
          method: 'PATCH',
          body: { progress: Number(progressForm.progress), note: progressForm.note },
        }),
      'Progress updated',
    )
  }

  const saveRepair = (event) => {
    event.preventDefault()
    run(
      'repair',
      () => api(`/admin/complaints/${id}/repair`, { method: 'PATCH', body: repair }),
      'Repair record saved',
    )
  }

  const saveStatus = (event) => {
    event.preventDefault()
    run(
      'status',
      () => api(`/admin/complaints/${id}/status`, { method: 'PATCH', body: statusForm }),
      'Status updated',
    )
  }

  const addNote = (event) => {
    event.preventDefault()
    run(
      'note',
      () => api(`/admin/complaints/${id}/notes`, { method: 'POST', body: { note } }),
      'Note added',
    ).then(() => setNote(''))
  }

  const addPhotos = (event) => {
    const files = Array.from(event.target.files || [])
    if (!files.length) return
    const form = new FormData()
    files.forEach((file) => form.append('photos', file))
    run(
      'photos',
      () => api(`/admin/complaints/${id}/photos`, { method: 'POST', form }),
      'Photos added',
    ).then(() => {
      event.target.value = ''
    })
  }

  const remove = async () => {
    if (!window.confirm(`Delete ${complaint.reference} permanently? This cannot be undone.`)) return
    setBusy('delete')
    try {
      const result = await api(`/admin/complaints/${id}`, { method: 'DELETE' })
      pushToast(result.message)
      navigate('/admin/complaints', { replace: true })
    } catch (requestError) {
      pushToast(requestError.message, 'error')
      setBusy('')
    }
  }

  if (loading) return <Spinner />

  if (error || !complaint) {
    return (
      <EmptyState
        title="Complaint not found"
        text={error || 'This record may have been deleted.'}
        action={
          <Link to="/admin/complaints" className="btn btn-primary btn-sm">
            <ArrowLeft size={15} /> Complaint queue
          </Link>
        }
      />
    )
  }

  const review = complaint.review || { status: 'pending', reason: '' }
  const repaired = complaint.status === 'Resolved'
  const mapPoints = toMapPoints([complaint])
  const hasGps = complaint.coordinates?.lat !== null

  return (
    <>
      <Link to="/admin/complaints" className="btn btn-ghost btn-sm" style={{ marginBottom: 14 }}>
        <ArrowLeft size={15} /> Complaint queue
      </Link>

      <div className="adm-record-head">
        <div>
          <span className="eyebrow">
            {complaint.reference} · reported {formatDate(complaint.createdAt)}
          </span>
          <h1>{complaint.title}</h1>
          <div className="adm-record-meta">
            <span>
              <MapPin size={13} aria-hidden="true" />
              {complaint.location?.address}
              {complaint.location?.street ? ` · ${complaint.location.street}` : ''}
              {complaint.location?.ward ? ` · ${complaint.location.ward}` : ''}
            </span>
            <span>
              <Wrench size={13} aria-hidden="true" />
              {complaint.category}
            </span>
            {complaint.poleNumber && <span>Pole {complaint.poleNumber}</span>}
          </div>
        </div>
        <div className="adm-record-badges">
          <span className={`review-tag review-${review.status}`}>
            {REVIEW_LABEL[review.status] || review.status}
          </span>
          <span className={`chip chip-${String(complaint.priority || 'Medium').toLowerCase()}`}>
            {complaint.priority || 'Medium'} priority
          </span>
          <StatusBadge status={complaint.status} />
        </div>
      </div>

      <div className="detail-grid">
        <div className="dash-col">
          <section className="card">
            <div className="detail-section">
              <h2>Review this report</h2>
              <p className="card-sub" style={{ marginBottom: 14 }}>
                Verification is recorded on the report and in the audit log. A reason is required
                when rejecting or marking a duplicate.
              </p>

              {review.status !== 'pending' && (
                <div className={`adm-review-state review-${review.status}`}>
                  <strong>{REVIEW_LABEL[review.status]}</strong>
                  <span>
                    {review.by ? `${review.by} · ${formatDateTime(review.at)}` : ''}
                  </span>
                  {review.reason && <p>{review.reason}</p>}
                </div>
              )}

              <textarea
                className="textarea"
                style={{ minHeight: 78, marginBottom: 12 }}
                maxLength={400}
                placeholder="Reason (required to reject or mark duplicate)"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />

              <div className="adm-button-row">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={Boolean(busy)}
                  onClick={() => decide('verified')}
                >
                  <BadgeCheck size={15} />
                  {busy === 'verified' ? 'Saving…' : 'Verify'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={Boolean(busy)}
                  onClick={() => decide('rejected')}
                >
                  <ShieldX size={15} />
                  {busy === 'rejected' ? 'Saving…' : 'Reject'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={Boolean(busy)}
                  onClick={() => decide('duplicate')}
                >
                  <CopyX size={15} />
                  {busy === 'duplicate' ? 'Saving…' : 'Mark duplicate'}
                </button>
              </div>
            </div>

            <div className="detail-section">
              <h2>Fault description</h2>
              <p className="body-text">{complaint.description}</p>
              {hasGps && (
                <p className="adm-coords">
                  GPS {complaint.coordinates.lat}, {complaint.coordinates.lng}
                </p>
              )}
            </div>

            <div className="detail-section">
              <h2>Exact reported location</h2>
              <p className="card-sub" style={{ marginBottom: 14 }}>
                {hasGps
                  ? 'The citizen pinned the faulty light on the map. Drag and zoom to inspect the spot before the crew is sent.'
                  : 'No GPS pin was shared, so this is placed near the ward centre. Use the street address and landmark below.'}
              </p>
              <FaultMap points={mapPoints} height={260} />
            </div>

            <div className="detail-section">
              <h2>Citizen photos</h2>
              {complaint.photos?.length ? (
                <div className="photo-grid">
                  {complaint.photos.map((photo) => (
                    <a key={photo} href={assetUrl(photo)} target="_blank" rel="noreferrer">
                      <img src={assetUrl(photo)} alt={complaint.title} loading="lazy" />
                    </a>
                  ))}
                </div>
              ) : (
                <p className="muted">No photos were attached.</p>
              )}
            </div>

            <div className="detail-section">
              <h2>Public status timeline</h2>
              <p className="card-sub" style={{ marginBottom: 14 }}>
                This is what the citizen sees. Internal notes and audit entries stay private.
              </p>
              <Timeline history={complaint.statusHistory} />
            </div>

            <div className="detail-section">
              <h2>Internal notes</h2>
              <p className="card-sub" style={{ marginBottom: 14 }}>
                Only administrators and the Owner can read these.
              </p>

              {complaint.internalNotes?.length ? (
                <ul className="adm-notes">
                  {complaint.internalNotes.map((entry, index) => (
                    <li key={`${entry.at}-${index}`}>
                      <div>
                        <strong>{entry.by}</strong>
                        <span>{formatDateTime(entry.at)}</span>
                      </div>
                      <p>{entry.note}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">No internal notes yet.</p>
              )}

              <form className="adm-note-form" onSubmit={addNote}>
                <textarea
                  className="textarea"
                  style={{ minHeight: 72 }}
                  maxLength={800}
                  placeholder="Crew availability, escalation, site access…"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
                <button type="submit" className="btn btn-primary btn-sm" disabled={busy === 'note'}>
                  {busy === 'note' ? 'Adding…' : 'Add internal note'}
                </button>
              </form>
            </div>
          </section>
        </div>

        <div className="dash-col">
          <section className="card">
            <div className="detail-section">
              <h2>
                <UserCog size={16} aria-hidden="true" /> Assignment & priority
              </h2>
              <p className="card-sub" style={{ marginBottom: 14 }}>
                Assigning a crew or technician moves a pending report into progress.
              </p>

              <form className="adm-form" onSubmit={saveAssignment}>
                <label>
                  <span>Crew</span>
                  <select
                    className="select"
                    value={assign.crewId}
                    onChange={(event) =>
                      setAssign((current) => ({ ...current, crewId: event.target.value }))
                    }
                  >
                    <option value="">No crew</option>
                    {data.crews.map((crew) => (
                      <option key={crew.id} value={crew.id}>
                        {crew.name} · {crew.status}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span>Technician</span>
                  <select
                    className="select"
                    value={assign.technicianId}
                    onChange={(event) =>
                      setAssign((current) => ({ ...current, technicianId: event.target.value }))
                    }
                  >
                    <option value="">No technician</option>
                    {data.technicians
                      .filter((technician) => technician.status === 'active')
                      .map((technician) => (
                        <option key={technician.id} value={technician.id}>
                          {technician.name}
                        </option>
                      ))}
                  </select>
                </label>

                <div className="adm-form-row">
                  <label>
                    <span>Priority</span>
                    <select
                      className="select"
                      value={assign.priority}
                      onChange={(event) =>
                        setAssign((current) => ({ ...current, priority: event.target.value }))
                      }
                    >
                      {PRIORITIES.map((priority) => (
                        <option key={priority} value={priority}>
                          {priority}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    <span>Target repair date</span>
                    <input
                      className="input"
                      type="date"
                      value={assign.targetRepairDate}
                      onChange={(event) =>
                        setAssign((current) => ({
                          ...current,
                          targetRepairDate: event.target.value,
                        }))
                      }
                    />
                  </label>
                </div>

                <label>
                  <span>Assignment note (optional)</span>
                  <input
                    className="input"
                    maxLength={500}
                    placeholder="Bucket truck booked for tomorrow"
                    value={assign.note}
                    onChange={(event) =>
                      setAssign((current) => ({ ...current, note: event.target.value }))
                    }
                  />
                </label>

                <button type="submit" className="btn btn-primary btn-block" disabled={busy === 'assign'}>
                  {busy === 'assign' ? 'Saving…' : 'Save assignment'}
                </button>
              </form>

              <dl className="info-list" style={{ marginTop: 16 }}>
                <div>
                  <dt>Assigned crew</dt>
                  <dd>{complaint.assignment?.crewName || 'Not assigned'}</dd>
                </div>
                <div>
                  <dt>Technician</dt>
                  <dd>{complaint.assignment?.technicianName || 'Not assigned'}</dd>
                </div>
                <div>
                  <dt>Target date</dt>
                  <dd>
                    {complaint.targetRepairDate
                      ? formatDate(complaint.targetRepairDate)
                      : 'Not set'}
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          <section className="card">
            <div className="detail-section">
              <h2>
                <Wrench size={16} aria-hidden="true" /> Repair progress
              </h2>

              <form className="adm-form" onSubmit={saveProgress}>
                <label>
                  <span>Progress · {progressForm.progress}%</span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={progressForm.progress}
                    onChange={(event) =>
                      setProgressForm((current) => ({
                        ...current,
                        progress: Number(event.target.value),
                      }))
                    }
                  />
                </label>

                <label>
                  <span>Progress note (shown to the citizen)</span>
                  <input
                    className="input"
                    maxLength={500}
                    placeholder="Lamp replaced, testing tonight"
                    value={progressForm.note}
                    onChange={(event) =>
                      setProgressForm((current) => ({ ...current, note: event.target.value }))
                    }
                  />
                </label>

                <button type="submit" className="btn btn-primary btn-block" disabled={busy === 'progress'}>
                  {busy === 'progress' ? 'Saving…' : 'Update progress'}
                </button>
              </form>
            </div>

            <div className="detail-section">
              <h2>Public status</h2>
              <form className="adm-form" onSubmit={saveStatus}>
                <label>
                  <span>Status</span>
                  <select
                    className="select"
                    value={statusForm.status}
                    onChange={(event) =>
                      setStatusForm((current) => ({ ...current, status: event.target.value }))
                    }
                  >
                    {STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span>Message for the citizen</span>
                  <textarea
                    className="textarea"
                    style={{ minHeight: 72 }}
                    maxLength={500}
                    value={statusForm.note}
                    onChange={(event) =>
                      setStatusForm((current) => ({ ...current, note: event.target.value }))
                    }
                  />
                </label>

                <button type="submit" className="btn btn-outline btn-block" disabled={busy === 'status'}>
                  {busy === 'status' ? 'Saving…' : 'Save public status'}
                </button>
              </form>
            </div>
          </section>

          <section className="card">
            <div className="detail-section">
              <h2>Repair cost & parts</h2>

              <form className="adm-form" onSubmit={saveRepair}>
                <div className="adm-form-row">
                  <label>
                    <span>Cost (₹)</span>
                    <input
                      className="input"
                      inputMode="decimal"
                      value={repair.cost}
                      onChange={(event) =>
                        setRepair((current) => ({ ...current, cost: event.target.value }))
                      }
                    />
                  </label>
                </div>

                <label>
                  <span>Parts used</span>
                  <input
                    className="input"
                    maxLength={400}
                    placeholder="LED driver, 90 W lamp"
                    value={repair.partsUsed}
                    onChange={(event) =>
                      setRepair((current) => ({ ...current, partsUsed: event.target.value }))
                    }
                  />
                </label>

                <label>
                  <span>Repair notes</span>
                  <textarea
                    className="textarea"
                    style={{ minHeight: 72 }}
                    maxLength={600}
                    value={repair.notes}
                    onChange={(event) =>
                      setRepair((current) => ({ ...current, notes: event.target.value }))
                    }
                  />
                </label>

                <button type="submit" className="btn btn-primary btn-block" disabled={busy === 'repair'}>
                  {busy === 'repair' ? 'Saving…' : 'Save repair record'}
                </button>
              </form>

              {complaint.repair?.cost !== null && complaint.repair?.cost !== undefined && (
                <p className="adm-coords">Recorded cost: ₹{complaint.repair.cost}</p>
              )}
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
                <p className="muted">No completion photos yet.</p>
              )}

              <label className="adm-upload">
                <Camera size={15} aria-hidden="true" />
                {busy === 'photos' ? 'Uploading…' : 'Upload completion photos'}
                <input type="file" accept="image/*" multiple onChange={addPhotos} disabled={busy === 'photos'} />
              </label>
              <p className="muted" style={{ marginTop: 8 }}>
                Up to three JPG, PNG or WebP photos, 5 MB each.
              </p>
            </div>
          </section>

          <section className="card">
            <div className="detail-section">
              <h2>Citizen</h2>
              <dl className="info-list">
                <div>
                  <dt>Name</dt>
                  <dd>{complaint.citizenName}</dd>
                </div>
                <div>
                  <dt>
                    <Mail size={11} aria-hidden="true" /> Email
                  </dt>
                  <dd>{complaint.citizenEmail || 'Not provided'}</dd>
                </div>
                <div>
                  <dt>
                    <Phone size={11} aria-hidden="true" /> Phone
                  </dt>
                  <dd>{complaint.citizenPhone || 'Not provided'}</dd>
                </div>
                <div>
                  <dt>Street</dt>
                  <dd>{complaint.location?.street || 'Not provided'}</dd>
                </div>
                <div>
                  <dt>Landmark</dt>
                  <dd>{complaint.location?.landmark || 'Not provided'}</dd>
                </div>
                <div>
                  <dt>Last updated</dt>
                  <dd>{formatDateTime(complaint.updatedAt)}</dd>
                </div>
              </dl>
            </div>
          </section>

          <section className="card">
            <div className="detail-section">
              <h2>
                <FileClock size={16} aria-hidden="true" /> Audit trail
              </h2>
              <p className="card-sub" style={{ marginBottom: 14 }}>
                Every administrative action on this report.
              </p>

              {data.audit?.length ? (
                <ul className="adm-audit-list">
                  {data.audit.map((entry) => (
                    <li key={entry.id}>
                      <span className="adm-audit-dot" aria-hidden="true" />
                      <div>
                        <strong>{AUDIT_LABEL[entry.action] || entry.action}</strong>
                        <span>
                          {entry.actorName} · {formatDateTime(entry.at)}
                        </span>
                        {entry.details && <p>{entry.details}</p>}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">No actions recorded yet.</p>
              )}
            </div>
          </section>

          <button
            type="button"
            className="btn btn-danger btn-block"
            onClick={remove}
            disabled={busy === 'delete'}
          >
            <Trash2 size={15} /> Delete this report
          </button>

          {repaired && (
            <p className="muted" style={{ marginTop: 10 }}>
              This report is resolved. Use the public status card to reopen it.
            </p>
          )}
        </div>
      </div>
    </>
  )
}
