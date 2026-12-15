import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  FilePlus2,
  MapPin,
  Wrench,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { usePrefs } from '../context/PrefsContext.jsx'
import { api } from '../lib/api.js'
import { formatDuration } from '../lib/format.js'
import PageHeader from '../components/PageHeader.jsx'
import StatCard from '../components/StatCard.jsx'
import { BarChart, StatusChart } from '../components/Charts.jsx'
import ComplaintCard from '../components/ComplaintCard.jsx'
import EmptyState from '../components/EmptyState.jsx'
import Spinner from '../components/Spinner.jsx'

export default function CitizenDashboard() {
  const { user } = useAuth()
  const { t } = usePrefs()
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    api('/complaints/stats/mine')
      .then((data) => {
        if (!cancelled) setStats(data)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const firstName = user?.name?.split(' ')[0] || ''

  return (
    <>
      <PageHeader
        eyebrow={t('app.department')}
        title={t('dash.welcome', { name: firstName })}
        subtitle={t('dash.subtitle')}
        actions={
          <Link to="/report" className="btn btn-primary">
            <FilePlus2 size={16} />
            {t('dash.newReport')}
          </Link>
        }
      />

      {loading && <Spinner />}

      {!loading && error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {!loading && stats && (
        <>
          <div className="stat-grid">
            <StatCard
              label={t('dash.totalComplaints')}
              value={stats.total}
              icon={ClipboardList}
              foot={
                <>
                  <strong>{stats.resolutionRate}%</strong> {t('dash.resolutionRate')}
                </>
              }
            />
            <StatCard
              label={t('dash.pending')}
              value={stats.pending}
              icon={Clock}
              tone="pending"
            />
            <StatCard
              label={t('dash.inProgress')}
              value={stats.inProgress}
              icon={Wrench}
              tone="progress"
            />
            <StatCard
              label={t('dash.resolved')}
              value={stats.resolved}
              icon={CheckCircle2}
              tone="resolved"
              foot={`${t('dash.avgResolution')}: ${formatDuration(stats.avgResolutionHours)}`}
            />
          </div>

          <div className="dash-grid">
            <div className="dash-col">
              <section className="card">
                <div className="card-head">
                  <div>
                    <h2 className="card-title">{t('dash.recent')}</h2>
                    <p className="card-sub">{t('dash.recentText')}</p>
                  </div>
                  <Link to="/complaints" className="btn btn-ghost btn-sm">
                    {t('dash.viewAll')}
                    <ArrowRight size={14} />
                  </Link>
                </div>
                <div className="card-body">
                  {stats.recent?.length ? (
                    <div className="complaint-list">
                      {stats.recent.map((complaint) => (
                        <ComplaintCard
                          key={complaint.id}
                          complaint={complaint}
                          to={`/complaints/${complaint.id}`}
                        />
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      title={t('dash.noComplaints')}
                      text={t('dash.noComplaintsText')}
                      action={
                        <Link to="/report" className="btn btn-primary btn-sm">
                          <FilePlus2 size={15} />
                          {t('dash.firstReport')}
                        </Link>
                      }
                    />
                  )}
                </div>
              </section>

              <div className="chart-row">
                <section className="card">
                  <div className="card-head">
                    <div>
                      <h2 className="card-title">{t('dash.last7')}</h2>
                      <p className="card-sub">{t('dash.last7Text')}</p>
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
                      <h2 className="card-title">{t('dash.categoryBreakdown')}</h2>
                      <p className="card-sub">{t('dash.categoryText')}</p>
                    </div>
                  </div>
                  <div className="card-body">
                    {stats.byCategory?.length ? (
                      <div className="category-list">
                        {stats.byCategory.slice(0, 5).map((row) => (
                          <div className="category-row" key={row.category}>
                            <div className="category-row-top">
                              <span>{t(`category.${row.category}`)}</span>
                              <span>{row.count}</span>
                            </div>
                            <div className="meter">
                              <span
                                style={{
                                  width: `${Math.max(
                                    6,
                                    (row.count / Math.max(1, stats.byCategory[0].count)) * 100,
                                  )}%`,
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="muted">{t('common.noResults')}</p>
                    )}
                  </div>
                </section>
              </div>
            </div>

            <div className="dash-col">
              <section className="card">
                <div className="card-head">
                  <div>
                    <h2 className="card-title">{t('dash.statusOverview')}</h2>
                    <p className="card-sub">{t('dash.statusOverviewText')}</p>
                  </div>
                </div>
                <div className="card-body">
                  <StatusChart
                    pending={stats.pending}
                    inProgress={stats.inProgress}
                    resolved={stats.resolved}
                  />
                </div>
              </section>

              <section className="card">
                <div className="card-head">
                  <div>
                    <h2 className="card-title">{t('dash.quickAction')}</h2>
                  </div>
                </div>
                <div className="card-body">
                  <div className="quick-actions">
                    <Link to="/report" className="quick-action">
                      <span className="qa-icon" aria-hidden="true">
                        <FilePlus2 size={18} />
                      </span>
                      <div>
                        <strong>{t('dash.quickReport')}</strong>
                        <span>{t('dash.quickReportText')}</span>
                      </div>
                      <ArrowRight size={16} />
                    </Link>
                    <Link to="/complaints" className="quick-action">
                      <span className="qa-icon" aria-hidden="true">
                        <MapPin size={18} />
                      </span>
                      <div>
                        <strong>{t('dash.quickTrack')}</strong>
                        <span>{t('dash.quickTrackText')}</span>
                      </div>
                      <ArrowRight size={16} />
                    </Link>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </>
      )}
    </>
  )
}
