import { useCallback, useEffect, useState } from 'react'
import { FileClock, RefreshCw, Search } from 'lucide-react'
import { api } from '../lib/api.js'
import { formatDateTime } from '../lib/format.js'
import PageHeader from '../components/PageHeader.jsx'
import Pagination from '../components/Pagination.jsx'
import EmptyState from '../components/EmptyState.jsx'
import Spinner from '../components/Spinner.jsx'

const ACTIONS = [
  'auth.sign-in',
  'security.2fa.enabled',
  'security.2fa.disabled',
  'admin.created',
  'owner.initialized',
  'invite.created',
  'invite.revoked',
  'admin.deactivated',
  'admin.reactivated',
  'admin.removed',
  'password.reset.requested',
  'password.reset',
  'password.recovered',
  'complaint.verified',
  'complaint.rejected',
  'complaint.duplicate',
  'complaint.assignment',
  'complaint.progress',
  'complaint.repair-record',
  'complaint.repair-photo',
  'complaint.internal-note',
  'complaint.status',
  'complaint.deleted',
  'pole.created',
  'pole.updated',
  'pole.deleted',
  'crew.created',
  'crew.updated',
  'crew.deleted',
  'ward.created',
  'ward.updated',
  'ward.deleted',
  'technician.created',
  'technician.activated',
  'technician.deactivated',
  'technician.deleted',
]

const AUDIT_LABEL = {
  'auth.sign-in': 'Staff signed in',
  'security.2fa.enabled': 'Two-factor enabled',
  'security.2fa.disabled': 'Two-factor disabled',
  'admin.created': 'Administrator registered',
  'owner.initialized': 'Super Admin initialized',
  'invite.created': 'Invitation generated',
  'invite.revoked': 'Invitation revoked',
  'admin.deactivated': 'Administrator deactivated',
  'admin.reactivated': 'Administrator reactivated',
  'admin.removed': 'Administrator removed',
  'password.reset.requested': 'Password reset link sent',
  'password.reset': 'Password reset with email link',
  'password.recovered': 'Password recovered by the owner',
  'complaint.verified': 'Report verified',
  'complaint.rejected': 'Report rejected',
  'complaint.duplicate': 'Report marked duplicate',
  'complaint.assignment': 'Crew / technician assigned',
  'complaint.progress': 'Repair progress updated',
  'complaint.repair-record': 'Repair cost recorded',
  'complaint.repair-photo': 'Completion photos uploaded',
  'complaint.internal-note': 'Internal note added',
  'complaint.status': 'Public status changed',
  'complaint.deleted': 'Report deleted',
  'pole.created': 'Pole registered',
  'pole.updated': 'Pole updated',
  'pole.deleted': 'Pole removed',
  'crew.created': 'Crew added',
  'crew.updated': 'Crew updated',
  'crew.deleted': 'Crew removed',
  'ward.created': 'Ward added',
  'ward.updated': 'Ward updated',
  'ward.deleted': 'Ward removed',
  'technician.created': 'Technician account created',
  'technician.activated': 'Technician reactivated',
  'technician.deactivated': 'Technician deactivated',
  'technician.deleted': 'Technician removed',
}

export default function AdminAudit() {
  const [filters, setFilters] = useState({ action: '', q: '', from: '', to: '' })
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((current) => ({ ...current, q: search.trim() }))
      setPage(1)
    }, 350)
    return () => clearTimeout(timer)
  }, [search])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams({ page: String(page), limit: '20' })
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.set(key, value)
      })
      setData(await api(`/admin/audit?${params.toString()}`))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [filters, page])

  useEffect(() => {
    load()
  }, [load])

  const setFilter = (key) => (event) => {
    const { value } = event.target
    setFilters((current) => ({ ...current, [key]: value }))
    setPage(1)
  }

  return (
    <>
      <PageHeader
        eyebrow="Accountability"
        title="Audit log"
        subtitle="Every administrative action on reports, crews, poles, wards and staff accounts."
        actions={
          <button type="button" className="btn btn-outline" onClick={load} disabled={loading}>
            <RefreshCw size={15} /> Refresh
          </button>
        }
      />

      <div className="adm-filterbar">
        <div className="search-input adm-search">
          <Search size={16} aria-hidden="true" />
          <input
            className="input"
            type="search"
            placeholder="Actor, target or detail…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <select className="select" value={filters.action} onChange={setFilter('action')}>
          <option value="">All actions</option>
          {ACTIONS.map((action) => (
            <option key={action} value={action}>
              {AUDIT_LABEL[action] || action}
            </option>
          ))}
        </select>

        <label className="adm-date">
          <span>From</span>
          <input className="input" type="date" value={filters.from} onChange={setFilter('from')} />
        </label>

        <label className="adm-date">
          <span>To</span>
          <input className="input" type="date" value={filters.to} onChange={setFilter('to')} />
        </label>
      </div>

      <section className="card">
        <div className="card-head">
          <div>
            <h2 className="card-title">
              <FileClock size={15} aria-hidden="true" /> {data ? `${data.total} entries` : 'Entries'}
            </h2>
            <p className="card-sub">Newest first. Entries are append-only.</p>
          </div>
        </div>
        <div className="card-body">
          {loading && <Spinner />}

          {!loading && error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          {!loading && !error && data && data.items.length === 0 && (
            <EmptyState
              icon={FileClock}
              title="No audit entries"
              text="Administrative actions will be recorded here."
            />
          )}

          {!loading && !error && data && data.items.length > 0 && (
            <ul className="adm-audit-list">
              {data.items.map((entry) => (
                <li key={entry.id}>
                  <span className={`adm-audit-dot role-${entry.actorRole}`} aria-hidden="true" />
                  <div>
                    <strong>{AUDIT_LABEL[entry.action] || entry.action}</strong>
                    <span>
                      {entry.actorName} ({entry.actorRole}) · {formatDateTime(entry.at)}
                      {entry.targetLabel ? ` · ${entry.targetLabel}` : ''}
                    </span>
                    {entry.details && <p>{entry.details}</p>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {!loading && data && (
        <Pagination
          page={data.page}
          totalPages={data.totalPages}
          total={data.total}
          onChange={setPage}
        />
      )}
    </>
  )
}
