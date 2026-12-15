import { useCallback, useEffect, useState } from 'react'
import { BarChart3, Download, RefreshCw } from 'lucide-react'
import { api } from '../lib/api.js'
import { useToast } from '../context/ToastContext.jsx'
import { formatDuration } from '../lib/format.js'
import PageHeader from '../components/PageHeader.jsx'
import StatCard from '../components/StatCard.jsx'
import { BarChart, StatusChart } from '../components/Charts.jsx'
import Spinner from '../components/Spinner.jsx'

const csvCell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`

export default function AdminAnalytics() {
  const { pushToast } = useToast()
  const [range, setRange] = useState({ from: '', to: '' })
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (range.from) params.set('from', range.from)
      if (range.to) params.set('to', range.to)
      setReport(await api(`/admin/analytics?${params.toString()}`))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [range])

  useEffect(() => {
    load()
  }, [load])

  const exportCsv = () => {
    if (!report) return
    const lines = [
      ['GlowFix street light report'],
      ['Range', report.range.from || 'start', report.range.to || 'today'],
      ['Reports', report.total],
      ['Pending', report.pending],
      ['In progress', report.inProgress],
      ['Resolved', report.resolved],
      ['Resolution rate (%)', report.resolutionRate],
      ['Average resolution (hours)', report.avgResolutionHours],
      ['Repair cost recorded (INR)', report.repairCost],
      ['Average repair cost (INR)', report.avgRepairCost],
      ['Overdue', report.overdue],
      ['Unassigned', report.unassigned],
      ['SLA compliance (%)', report.sla.complianceRate],
      [],
      ['Ward', 'Reports'],
      ...report.byWard.map((row) => [row.ward, row.count]),
      [],
      ['Fault type', 'Reports'],
      ...report.byCategory.map((row) => [row.category, row.count]),
      [],
      ['Priority', 'Reports'],
      ...report.byPriority.map((row) => [row.priority, row.count]),
      [],
      ['Month', 'Reports', 'Resolved'],
      ...report.monthly.map((row) => [row.label, row.count, row.resolved]),
    ]

    const csv = lines.map((line) => line.map(csvCell).join(',')).join('\r\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `glowfix-report-${report.range.from || 'all'}-to-${report.range.to || 'today'}.csv`
    link.click()
    URL.revokeObjectURL(url)
    pushToast('Report exported as CSV.')
  }

  return (
    <>
      <PageHeader
        eyebrow="Analytics"
        title="Reports & performance"
        subtitle="Repair performance, cost and service-level reporting for the street light division."
        actions={
          <>
            <button type="button" className="btn btn-outline" onClick={load} disabled={loading}>
              <RefreshCw size={15} /> Refresh
            </button>
            <button type="button" className="btn btn-primary" onClick={exportCsv} disabled={!report}>
              <Download size={15} /> Export CSV
            </button>
          </>
        }
      />

      <div className="adm-filterbar">
        <label className="adm-date">
          <span>From</span>
          <input
            className="input"
            type="date"
            value={range.from}
            max={range.to || undefined}
            onChange={(event) =>
              setRange((current) => ({ ...current, from: event.target.value }))
            }
          />
        </label>
        <label className="adm-date">
          <span>To</span>
          <input
            className="input"
            type="date"
            value={range.to}
            min={range.from || undefined}
            onChange={(event) => setRange((current) => ({ ...current, to: event.target.value }))}
          />
        </label>
        {(range.from || range.to) && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setRange({ from: '', to: '' })}
          >
            Clear range
          </button>
        )}
      </div>

      {loading && !report && <Spinner />}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {report && (
        <>
          <div className="stat-grid">
            <StatCard
              label="Reports in range"
              value={report.total}
              icon={BarChart3}
              foot={`${report.pending} pending · ${report.inProgress} in progress`}
            />
            <StatCard
              label="Resolution rate"
              value={`${report.resolutionRate}%`}
              icon={BarChart3}
              tone="resolved"
              foot={`${report.resolved} resolved · ${formatDuration(report.avgResolutionHours)} average`}
            />
            <StatCard
              label="Repair cost"
              value={`₹${report.repairCost.toLocaleString('en-IN')}`}
              icon={BarChart3}
              tone="progress"
              foot={`₹${report.avgRepairCost.toLocaleString('en-IN')} average per repair`}
            />
            <StatCard
              label="Overdue"
              value={report.overdue}
              icon={BarChart3}
              tone={report.overdue ? 'pending' : 'resolved'}
              foot={`${report.sla.complianceRate}% completed by the target date`}
            />
          </div>

          <div className="adm-grid adm-grid-3">
            <section className="card">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Status split</h2>
                  <p className="card-sub">All reports in the selected range.</p>
                </div>
              </div>
              <div className="card-body">
                <StatusChart
                  pending={report.pending}
                  inProgress={report.inProgress}
                  resolved={report.resolved}
                />
              </div>
            </section>

            <section className="card">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Fault types</h2>
                  <p className="card-sub">What citizens are reporting.</p>
                </div>
              </div>
              <div className="card-body">
                <BarChart
                  data={report.byCategory.slice(0, 6).map((row) => ({
                    label: row.category.split(' ')[0],
                    value: row.count,
                  }))}
                />
                <ul className="adm-rank" style={{ marginTop: 12 }}>
                  {report.byCategory.slice(0, 4).map((row) => (
                    <li key={row.category}>
                      <span>{row.category}</span>
                      <strong>{row.count}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            <section className="card">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Ward load</h2>
                  <p className="card-sub">Reports by ward in range.</p>
                </div>
              </div>
              <div className="card-body">
                <ul className="adm-rank">
                  {report.byWard.slice(0, 7).map((row) => (
                    <li key={row.ward}>
                      <span>{row.ward || 'Unassigned ward'}</span>
                      <strong>{row.count}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>

          <div className="adm-grid">
            <section className="card">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Six month trend</h2>
                  <p className="card-sub">Reports received and resolved each month.</p>
                </div>
              </div>
              <div className="card-body">
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Month</th>
                        <th>Received</th>
                        <th>Resolved</th>
                        <th>Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.monthly.map((row) => (
                        <tr key={row.key}>
                          <td>
                            <span className="cell-title">{row.label}</span>
                          </td>
                          <td>{row.count}</td>
                          <td>{row.resolved}</td>
                          <td>
                            {row.count ? Math.round((row.resolved / row.count) * 100) : 0}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            <section className="card">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Service levels</h2>
                  <p className="card-sub">Target repair dates and review progress.</p>
                </div>
              </div>
              <div className="card-body">
                <dl className="info-list">
                  <div>
                    <dt>Reports with a target date</dt>
                    <dd>{report.sla.withTarget}</dd>
                  </div>
                  <div>
                    <dt>Completed on or before target</dt>
                    <dd>{report.sla.onTime}</dd>
                  </div>
                  <div>
                    <dt>Overdue now</dt>
                    <dd>{report.sla.breached}</dd>
                  </div>
                  <div>
                    <dt>Compliance rate</dt>
                    <dd>{report.sla.complianceRate}%</dd>
                  </div>
                  <div>
                    <dt>Awaiting review</dt>
                    <dd>{report.review.pending}</dd>
                  </div>
                  <div>
                    <dt>Unassigned work</dt>
                    <dd>{report.unassigned}</dd>
                  </div>
                  <div>
                    <dt>Average repair progress</dt>
                    <dd>{report.avgProgress}%</dd>
                  </div>
                </dl>
              </div>
            </section>
          </div>
        </>
      )}
    </>
  )
}
