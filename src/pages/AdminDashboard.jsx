import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import {
  AlertTriangle,
  ClipboardList,
  Clock3,
  MapPin,
  RefreshCw,
  ShieldQuestion,
  UserX,
  Wrench,
} from 'lucide-react'
import { api } from '../lib/api.js'
import { formatDuration } from '../lib/format.js'
import PageHeader from '../components/PageHeader.jsx'
import StatCard from '../components/StatCard.jsx'
import { BarChart, StatusChart } from '../components/Charts.jsx'
import ComplaintTable from '../components/ComplaintTable.jsx'
import EmptyState from '../components/EmptyState.jsx'
import FaultMap, { toMapPoints } from '../components/FaultMap.jsx'
import Spinner from '../components/Spinner.jsx'

const REVIEW_LABEL = {
  pending: 'Awaiting review',
  verified: 'Verified',
  rejected: 'Rejected',
  duplicate: 'Duplicate',
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null)
  const [complaints, setComplaints] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filters, setFilters] = useState({ ward: '', street: '', location: '' })

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [statsData, list] = await Promise.all([
        api('/admin/stats'),
        api('/admin/complaints?limit=200'),
      ])
      setStats(statsData)
      setComplaints(list.items || [])
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const points = toMapPoints(complaints)

  const wardOptions = [
    ...new Set(complaints.map((row) => row.location?.ward).filter(Boolean)),
  ].sort()

  const matchesMapFilters = (row) => {
    const ward = row.location?.ward || ''
    const street = row.location?.street || ''
    const address = row.location?.address || ''

    if (filters.ward && ward !== filters.ward) return false
    if (filters.street) {
      const needle = filters.street.trim().toLowerCase()
      if (!`${street} ${address}`.toLowerCase().includes(needle)) return false
    }
    if (filters.location) {
      const needle = filters.location.trim().toLowerCase()
      const haystack =
        `${address} ${street} ${row.location?.landmark || ''} ${row.poleNumber || ''} ${row.reference}`.toLowerCase()
      if (!haystack.includes(needle)) return false
    }
    return true
  }

  const visiblePoints = points.filter(matchesMapFilters)
  const activeMapFilters = Object.values(filters).filter(Boolean).length
  const setMapFilter = (key) => (event) => {
    const { value } = event.target
    setFilters((current) => ({ ...current, [key]: value }))
  }

  return (
    <>
      <PageHeader
        eyebrow="Municipal control room"
        title="City overview"
        subtitle="Every street light report, crew and repair across the city — updated live."
        actions={
          <>
            <button type="button" className="btn btn-outline" onClick={load} disabled={loading}>
              <RefreshCw size={15} /> Refresh
            </button>
            <Link to="/admin/complaints" className="btn btn-primary">
              <ClipboardList size={16} /> Open complaint queue
            </Link>
          </>
        }
      />

      {loading && !stats && <Spinner />}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {stats && (
        <>
          <div className="stat-grid">
            <StatCard
              label="All reports"
              value={stats.total}
              icon={ClipboardList}
              foot={`${stats.resolutionRate}% resolved · ${stats.citizens} citizens`}
            />
            <StatCard
              label="Awaiting review"
              value={stats.review.pending}
              icon={ShieldQuestion}
              tone="pending"
              foot={`${stats.review.verified} verified · ${stats.review.rejected} rejected`}
            />
            <StatCard
              label="In progress"
              value={stats.inProgress}
              icon={Wrench}
              tone="progress"
              foot={`${stats.unassigned} not yet assigned`}
            />
            <StatCard
              label="Overdue"
              value={stats.overdue}
              icon={AlertTriangle}
              tone={stats.overdue ? 'pending' : 'resolved'}
              foot="Past the target repair date"
            />
          </div>

          <div className="adm-grid">
            <section className="card adm-map-card">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Fault map</h2>
                  <p className="card-sub">
                    {activeMapFilters
                      ? `${visiblePoints.length} of ${points.length} reports match these filters.`
                      : `${points.length} report${points.length === 1 ? '' : 's'} plotted.`}{' '}
                    Select a marker to see the record, drag to pan and use the buttons to zoom.
                  </p>
                </div>
                <span className="pill">
                  <MapPin size={13} aria-hidden="true" /> Bengaluru
                </span>
              </div>
              <div className="card-body">
                <div className="adm-filterbar adm-map-filters">
                  <select
                    className="select"
                    value={filters.ward}
                    onChange={setMapFilter('ward')}
                    aria-label="Filter the map by ward"
                  >
                    <option value="">All wards</option>
                    {wardOptions.map((ward) => (
                      <option key={ward} value={ward}>
                        {ward}
                      </option>
                    ))}
                  </select>

                  <input
                    className="input"
                    placeholder="Street or area"
                    value={filters.street}
                    onChange={setMapFilter('street')}
                    aria-label="Filter the map by street"
                  />

                  <input
                    className="input adm-search"
                    placeholder="Location, landmark, pole or reference"
                    value={filters.location}
                    onChange={setMapFilter('location')}
                    aria-label="Filter the map by location"
                  />

                  {activeMapFilters > 0 && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setFilters({ ward: '', street: '', location: '' })}
                    >
                      Clear {activeMapFilters} filter{activeMapFilters === 1 ? '' : 's'}
                    </button>
                  )}
                </div>

                <FaultMap points={visiblePoints} height={400} />
              </div>
            </section>

            <section className="card">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Status split</h2>
                  <p className="card-sub">Where the queue stands right now.</p>
                </div>
              </div>
              <div className="card-body">
                <StatusChart
                  pending={stats.pending}
                  inProgress={stats.inProgress}
                  resolved={stats.resolved}
                />
                <div className="adm-mini-stats">
                  <div>
                    <strong>{stats.review.pending}</strong>
                    <span>awaiting review</span>
                  </div>
                  <div>
                    <strong>{stats.review.duplicate}</strong>
                    <span>duplicates</span>
                  </div>
                  <div>
                    <strong>{formatDuration(stats.avgResolutionHours)}</strong>
                    <span>avg resolution</span>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <div className="adm-grid adm-grid-3">
            <section className="card">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Priority mix</h2>
                  <p className="card-sub">Workload by priority.</p>
                </div>
              </div>
              <div className="card-body">
                {stats.byPriority.map((row) => (
                  <div className="category-row" key={row.priority}>
                    <div className="category-row-top">
                      <span className={`chip chip-${row.priority.toLowerCase()}`}>
                        {row.priority}
                      </span>
                      <span>{row.count}</span>
                    </div>
                    <div className="meter">
                      <span
                        className={`meter-${row.priority.toLowerCase()}`}
                        style={{
                          width: `${Math.max(
                            row.count ? 6 : 0,
                            (row.count / Math.max(1, stats.total)) * 100,
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="card">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Last 7 days</h2>
                  <p className="card-sub">Reports received each day.</p>
                </div>
              </div>
              <div className="card-body">
                <BarChart
                  data={(stats.trend || []).map((day) => ({
                    label: day.label,
                    value: day.count,
                  }))}
                />
              </div>
            </section>

            <section className="card">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Ward load</h2>
                  <p className="card-sub">Open reports by ward.</p>
                </div>
              </div>
              <div className="card-body">
                {stats.byWard.length ? (
                  <ul className="adm-rank">
                    {stats.byWard.slice(0, 6).map((row) => (
                      <li key={row.ward}>
                        <span>{row.ward || 'Unassigned ward'}</span>
                        <strong>{row.count}</strong>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted">No reports yet.</p>
                )}
              </div>
            </section>
          </div>

          <section className="card">
            <div className="card-head">
              <div>
                <h2 className="card-title">Newest reports</h2>
                <p className="card-sub">The most recent citizen submissions.</p>
              </div>
              <Link to="/admin/complaints" className="btn btn-ghost btn-sm">
                See all <Clock3 size={14} />
              </Link>
            </div>
            <div className="card-body">
              {stats.recent?.length ? (
                <ComplaintTable complaints={stats.recent} />
              ) : (
                <EmptyState
                  icon={ClipboardList}
                  title="No reports yet"
                  text="Citizen submissions will appear here."
                />
              )}
            </div>
          </section>

          {stats.unassigned > 0 && (
            <div className="adm-callout">
              <UserX size={17} aria-hidden="true" />
              <div>
                <strong>
                  {stats.unassigned} report{stats.unassigned === 1 ? '' : 's'} still need a crew or
                  technician.
                </strong>
                <span>
                  Assign them from the complaint queue — {REVIEW_LABEL.pending.toLowerCase()} work
                  is listed first.
                </span>
              </div>
              <Link to="/admin/complaints" className="btn btn-outline btn-sm">
                Assign work
              </Link>
            </div>
          )}
        </>
      )}
    </>
  )
}
