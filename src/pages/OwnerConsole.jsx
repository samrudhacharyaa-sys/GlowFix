import { useCallback, useEffect, useState } from 'react'
import {
  Check,
  Copy,
  Crown,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import { api } from '../lib/api.js'
import { useToast } from '../context/ToastContext.jsx'
import { formatDate } from '../lib/format.js'
import PageHeader from '../components/PageHeader.jsx'
import Field from '../components/Field.jsx'

const EXPIRY_OPTIONS = [
  { hours: 24, label: '24 hours' },
  { hours: 72, label: '3 days' },
  { hours: 168, label: '7 days' },
]

const STATUS_LABEL = {
  pending: 'Pending',
  used: 'Used',
  expired: 'Expired',
  revoked: 'Revoked',
}

const statusTone = (status) =>
  status === 'used' ? 'resolved' : status === 'pending' ? 'progress' : 'pending'

export default function OwnerConsole() {
  const { pushToast } = useToast()

  const [overview, setOverview] = useState(null)
  const [invites, setInvites] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [form, setForm] = useState({ email: '', hours: 24 })
  const [formErrors, setFormErrors] = useState({})
  const [generating, setGenerating] = useState(false)
  const [issued, setIssued] = useState(null)
  const [copied, setCopied] = useState(false)
  const [busyId, setBusyId] = useState('')

  const load = useCallback(async () => {
    setError('')
    try {
      const [overviewData, inviteData] = await Promise.all([
        api('/owner/overview'),
        api('/owner/invites'),
      ])
      setOverview(overviewData)
      setInvites(inviteData.invites || [])
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const refresh = async () => {
    await load()
  }

  const generate = async (event) => {
    event.preventDefault()
    setFormErrors({})
    setGenerating(true)
    try {
      const data = await api('/owner/invites', {
        method: 'POST',
        body: { email: form.email.trim(), hours: Number(form.hours) },
      })
      setIssued({ code: data.code, invite: data.invite })
      setCopied(false)
      setForm((current) => ({ ...current, email: '' }))
      pushToast('Invitation created. Share the code now — it is shown once.')
      await refresh()
    } catch (requestError) {
      setFormErrors(requestError.errors || {})
      pushToast(requestError.message, 'error')
    } finally {
      setGenerating(false)
    }
  }

  const copyCode = async () => {
    if (!issued?.code) return
    try {
      await navigator.clipboard.writeText(issued.code)
      setCopied(true)
      pushToast('Invitation code copied.')
    } catch {
      pushToast('Select the code and copy it manually.', 'error')
    }
  }

  const revoke = async (invite) => {
    if (!window.confirm('Revoke this invitation? The code will stop working immediately.')) return
    setBusyId(invite.id)
    try {
      const data = await api(`/owner/invites/${invite.id}/revoke`, { method: 'POST' })
      pushToast(data.message)
      await refresh()
    } catch (requestError) {
      pushToast(requestError.message, 'error')
    } finally {
      setBusyId('')
    }
  }

  const setStatus = async (admin, status) => {
    const verb = status === 'deactivated' ? 'Deactivate' : 'Reactivate'
    if (!window.confirm(`${verb} ${admin.name}?`)) return
    setBusyId(admin.id)
    try {
      const data = await api(`/owner/admins/${admin.id}`, { method: 'PATCH', body: { status } })
      pushToast(data.message)
      await refresh()
    } catch (requestError) {
      pushToast(requestError.message, 'error')
    } finally {
      setBusyId('')
    }
  }

  const remove = async (admin) => {
    if (
      !window.confirm(
        `Remove ${admin.name} permanently? Their administrator access ends now and the account is deleted.`,
      )
    ) {
      return
    }
    setBusyId(admin.id)
    try {
      const data = await api(`/owner/admins/${admin.id}`, { method: 'DELETE' })
      pushToast(data.message)
      await refresh()
    } catch (requestError) {
      pushToast(requestError.message, 'error')
    } finally {
      setBusyId('')
    }
  }

  const capacity = overview?.capacity || { active: 0, limit: 10, remaining: 10 }
  const admins = overview?.admins || []
  const pending = invites.filter((invite) => invite.status === 'pending').length

  return (
    <>
      <PageHeader
        title="Owner console"
        eyebrow="Owner only"
        subtitle="Manage administrator seats and issue single-use invitations. Citizens can never reach this page, and every request here is verified on the backend."
        actions={
          <button type="button" className="btn btn-outline" onClick={refresh} disabled={loading}>
            <RefreshCw size={15} />
            Refresh
          </button>
        }
      />

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 18 }}>
          {error}
        </div>
      )}

      <div className="stat-grid">
        <article className="stat-card tone-progress">
          <div className="stat-head">
            <span className="stat-label">Active administrators</span>
            <span className="stat-icon">
              <Users size={18} aria-hidden="true" />
            </span>
          </div>
          <div className="stat-value">
            {capacity.active}
            <span className="stat-limit"> / {capacity.limit}</span>
          </div>
          <div className="stat-foot">
            The Super Admin holds {capacity.ownerSeats || 1} of the {capacity.limit} seats
          </div>
        </article>

        <article className="stat-card tone-resolved">
          <div className="stat-head">
            <span className="stat-label">Seats remaining</span>
            <span className="stat-icon">
              <UserPlus size={18} aria-hidden="true" />
            </span>
          </div>
          <div className="stat-value">{capacity.remaining}</div>
          <div className="stat-foot">
            {capacity.remaining === 0
              ? 'Deactivate an admin to free a seat'
              : 'Including the Super Admin seat'}
          </div>
        </article>

        <article className="stat-card tone-pending">
          <div className="stat-head">
            <span className="stat-label">Pending invitations</span>
            <span className="stat-icon">
              <KeyRound size={18} aria-hidden="true" />
            </span>
          </div>
          <div className="stat-value">{pending}</div>
          <div className="stat-foot">Single use · hashed at rest</div>
        </article>

        <article className="stat-card tone-brand">
          <div className="stat-head">
            <span className="stat-label">Owner account</span>
            <span className="stat-icon">
              <Crown size={18} aria-hidden="true" />
            </span>
          </div>
          <div className="stat-value stat-value-sm">{overview?.owner?.name || '—'}</div>
          <div className="stat-foot">{overview?.owner?.email || ''}</div>
        </article>
      </div>

      <div className="stack">
        <section className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Generate an invitation</h2>
              <p className="card-sub">
                The administrator registers at <strong>/admin/register</strong> with this code. It can be
                used once and is stored only as a hash.
              </p>
            </div>
          </div>
          <div className="card-body">
            <form className="invite-form" onSubmit={generate} noValidate>
              <Field
                label="Bind to a specific email"
                htmlFor="invite-email"
                error={formErrors.email}
                hint="Optional. Leave blank to let any address use it."
              >
                <input
                  id="invite-email"
                  className={`input${formErrors.email ? ' has-error' : ''}`}
                  type="email"
                  placeholder="asha.rao@city.gov.in"
                  value={form.email}
                  onChange={(event) => {
                    setForm((current) => ({ ...current, email: event.target.value }))
                    setFormErrors((current) => ({ ...current, email: undefined }))
                  }}
                />
              </Field>

              <Field label="Expires in" htmlFor="invite-hours" error={formErrors.hours}>
                <select
                  id="invite-hours"
                  className="select"
                  value={form.hours}
                  onChange={(event) => setForm((current) => ({ ...current, hours: event.target.value }))}
                >
                  {EXPIRY_OPTIONS.map((option) => (
                    <option key={option.hours} value={option.hours}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>

              <button type="submit" className="btn btn-primary" disabled={generating}>
                <KeyRound size={15} />
                {generating ? 'Generating…' : 'Generate code'}
              </button>
            </form>

            {issued && (
              <div className="code-reveal" role="status" aria-live="polite">
                <div>
                  <strong>Share this code once</strong>
                  <span>
                    {issued.invite.email || 'Any email address'} · expires{' '}
                    {formatDate(issued.invite.expiresAt)}
                  </span>
                </div>
                <code>{issued.code}</code>
                <button type="button" className="btn btn-outline btn-sm" onClick={copyCode}>
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <p className="code-reveal-hint">
                  This is the only time the code is shown. It is not stored in plaintext and cannot be
                  recovered later — revoke it and generate a new one if it is lost.
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Administrators</h2>
              <p className="card-sub">
                {capacity.used || capacity.active} of {capacity.limit} seats in use, including the Super
                Admin. Deactivated administrators keep their account but cannot sign in and do not count
                toward the limit.
              </p>
            </div>
          </div>
          <div className="card-body">
            {loading && <p className="muted">Loading administrators…</p>}

            {!loading && admins.length === 0 && (
              <p className="muted">No administrator accounts yet. Generate an invitation to add one.</p>
            )}

            {!loading && admins.length > 0 && (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Administrator</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Added</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {admins.map((admin) => {
                      const deactivated = admin.status === 'deactivated'
                      return (
                        <tr key={admin.id}>
                          <td>
                            <span className="cell-title">{admin.name}</span>
                            <span className="cell-sub">{admin.email}</span>
                          </td>
                          <td>
                            <span className="pill">
                              <ShieldCheck size={12} aria-hidden="true" />
                              Administrator
                            </span>
                          </td>
                          <td>
                            <span className={`badge badge-${deactivated ? 'pending' : 'resolved'}`}>
                              <span className="dot" aria-hidden="true" />
                              {deactivated ? 'Deactivated' : 'Active'}
                            </span>
                          </td>
                          <td>
                            <span className="cell-sub">{formatDate(admin.createdAt)}</span>
                          </td>
                          <td>
                            <div className="table-actions">
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                disabled={busyId === admin.id}
                                onClick={() => setStatus(admin, deactivated ? 'active' : 'deactivated')}
                              >
                                {deactivated ? <ShieldCheck size={14} /> : <ShieldOff size={14} />}
                                {deactivated ? 'Reactivate' : 'Deactivate'}
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                disabled={busyId === admin.id}
                                onClick={() => remove(admin)}
                              >
                                <Trash2 size={14} />
                                Remove
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Invitations</h2>
              <p className="card-sub">
                Pending, used, expired and revoked codes, and which administrator registered with each.
              </p>
            </div>
          </div>
          <div className="card-body">
            {loading && <p className="muted">Loading invitations…</p>}

            {!loading && invites.length === 0 && (
              <p className="muted">No invitations have been generated yet.</p>
            )}

            {!loading && invites.length > 0 && (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Issued</th>
                      <th>Bound email</th>
                      <th>Status</th>
                      <th>Expires</th>
                      <th>Registered admin</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {invites.map((invite) => (
                      <tr key={invite.id}>
                        <td>
                          <span className="cell-sub">{formatDate(invite.createdAt)}</span>
                        </td>
                        <td>
                          <span className="cell-sub">{invite.email || 'Any address'}</span>
                        </td>
                        <td>
                          <span className={`badge badge-${statusTone(invite.status)}`}>
                            <span className="dot" aria-hidden="true" />
                            {STATUS_LABEL[invite.status] || invite.status}
                          </span>
                        </td>
                        <td>
                          <span className="cell-sub">{formatDate(invite.expiresAt)}</span>
                        </td>
                        <td>
                          <span className="cell-sub">
                            {invite.usedBy || (invite.revokedAt ? 'Revoked before use' : '—')}
                          </span>
                        </td>
                        <td>
                          <div className="table-actions">
                            {invite.status === 'pending' && (
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                disabled={busyId === invite.id}
                                onClick={() => revoke(invite)}
                              >
                                Revoke
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </div>
    </>
  )
}
