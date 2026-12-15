import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, CheckCircle2, ClipboardList, FilePlus2, Search } from 'lucide-react'
import { usePrefs } from '../context/PrefsContext.jsx'
import { api } from '../lib/api.js'
import PageHeader from '../components/PageHeader.jsx'
import ComplaintCard from '../components/ComplaintCard.jsx'
import EmptyState from '../components/EmptyState.jsx'
import Pagination from '../components/Pagination.jsx'
import Spinner from '../components/Spinner.jsx'

const TABS = [
  { value: '', label: 'common.all' },
  { value: 'Pending', label: 'status.Pending' },
  { value: 'In Progress', label: 'status.In Progress' },
  { value: 'Resolved', label: 'status.Resolved' },
]

export default function MyComplaints() {
  const { t } = usePrefs()
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [counts, setCounts] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/complaints/stats/mine')
      .then(setCounts)
      .catch(() => {})
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim())
      setPage(1)
    }, 350)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')

    const params = new URLSearchParams({ page: String(page), limit: '8' })
    if (status) params.set('status', status)
    if (query) params.set('q', query)

    api(`/complaints/mine?${params.toString()}`)
      .then((result) => {
        if (!cancelled) setData(result)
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
  }, [status, query, page])

  const countsByStatus = {
    '': counts?.total,
    Pending: counts?.pending,
    'In Progress': counts?.inProgress,
    Resolved: counts?.resolved,
  }

  return (
    <>
      <PageHeader
        title={t('complaints.title')}
        subtitle={t('complaints.subtitle')}
        actions={
          <Link to="/report" className="btn btn-primary">
            <FilePlus2 size={16} />
            {t('dash.newReport')}
          </Link>
        }
      />

      <div className="toolbar">
        <div className="segmented" role="tablist" aria-label={t('common.status')}>
          {TABS.map((tab) => (
            <button
              key={tab.value || 'all'}
              type="button"
              role="tab"
              aria-selected={status === tab.value}
              className={`segment${status === tab.value ? ' active' : ''}`}
              onClick={() => {
                setStatus(tab.value)
                setPage(1)
              }}
            >
              {t(tab.label)}
              {countsByStatus[tab.value] !== undefined && (
                <span className="count">{countsByStatus[tab.value]}</span>
              )}
            </button>
          ))}
        </div>

        <div className="search-input">
          <Search size={16} aria-hidden="true" />
          <input
            className="input"
            type="search"
            placeholder={t('complaints.searchPlaceholder')}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label={t('common.search')}
          />
        </div>
      </div>

      <section className="card">
        <div className="card-body">
          {loading && <Spinner />}

          {!loading && error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          {!loading && !error && data && data.items.length === 0 && (
            <EmptyState
              icon={ClipboardList}
              title={t('complaints.empty')}
              text={t('complaints.emptyText')}
              action={
                <Link to="/report" className="btn btn-primary btn-sm">
                  {t('landing.ctaReport')}
                  <ArrowRight size={15} />
                </Link>
              }
            />
          )}

          {!loading && !error && data && data.items.length > 0 && (
            <div className="complaint-list">
              {data.items.map((complaint) => (
                <ComplaintCard
                  key={complaint.id}
                  complaint={complaint}
                  to={`/complaints/${complaint.id}`}
                />
              ))}
            </div>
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

      {!loading && !error && data && data.total === 0 && !query && !status && (
        <p className="auth-note" style={{ justifyContent: 'center', marginTop: 18 }}>
          <CheckCircle2 size={14} aria-hidden="true" />
          {t('dash.noComplaintsText')}
        </p>
      )}
    </>
  )
}
