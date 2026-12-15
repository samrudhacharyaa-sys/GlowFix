import { useEffect, useState } from 'react'
import { ClipboardList, Filter, Search, X } from 'lucide-react'
import { api } from '../lib/api.js'
import PageHeader from '../components/PageHeader.jsx'
import ComplaintTable from '../components/ComplaintTable.jsx'
import EmptyState from '../components/EmptyState.jsx'
import Pagination from '../components/Pagination.jsx'
import Spinner from '../components/Spinner.jsx'
import { CATEGORIES } from './ReportFault.jsx'

const STATUSES = ['Pending', 'In Progress', 'Resolved']
const PRIORITIES = ['Low', 'Medium', 'High', 'Critical']
const REVIEWS = [
  { value: 'pending', label: 'Awaiting review' },
  { value: 'verified', label: 'Verified' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'duplicate', label: 'Duplicate' },
]

const EMPTY_FILTERS = {
  status: '',
  category: '',
  ward: '',
  priority: '',
  review: '',
  street: '',
  from: '',
  to: '',
}

export default function ManageComplaints() {
  const [wards, setWards] = useState([])
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/admin/wards')
      .then((result) => setWards(result.wards || []))
      .catch(() => setWards([]))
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

    const params = new URLSearchParams({ page: String(page), limit: '15' })
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.set(key, value)
    })
    if (query) params.set('q', query)

    api(`/admin/complaints?${params.toString()}`)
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
  }, [filters, query, page])

  const setFilter = (key) => (event) => {
    const { value } = event.target
    setFilters((current) => ({ ...current, [key]: value }))
    setPage(1)
  }

  const activeCount = Object.values(filters).filter(Boolean).length + (query ? 1 : 0)

  return (
    <>
      <PageHeader
        eyebrow="Complaint queue"
        title="All citizen reports"
        subtitle="Filter by ward, street, date, status, fault type or priority; open a record to act on it."
        actions={
          activeCount > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setFilters(EMPTY_FILTERS)
                setSearch('')
                setQuery('')
                setPage(1)
              }}
            >
              <X size={14} /> Clear {activeCount} filter{activeCount === 1 ? '' : 's'}
            </button>
          )
        }
      />

      <div className="adm-filterbar">
        <div className="search-input adm-search">
          <Search size={16} aria-hidden="true" />
          <input
            className="input"
            type="search"
            placeholder="Search reference, pole, street, citizen…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search complaints"
          />
        </div>

        <select className="select" value={filters.status} onChange={setFilter('status')} aria-label="Status">
          <option value="">All statuses</option>
          {STATUSES.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>

        <select className="select" value={filters.review} onChange={setFilter('review')} aria-label="Review">
          <option value="">All review states</option>
          {REVIEWS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>

        <select className="select" value={filters.priority} onChange={setFilter('priority')} aria-label="Priority">
          <option value="">All priorities</option>
          {PRIORITIES.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>

        <select className="select" value={filters.category} onChange={setFilter('category')} aria-label="Fault type">
          <option value="">All fault types</option>
          {CATEGORIES.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>

        <select className="select" value={filters.ward} onChange={setFilter('ward')} aria-label="Ward">
          <option value="">All wards</option>
          {wards.map((ward) => (
            <option key={ward.id} value={ward.name}>
              {ward.name}
            </option>
          ))}
        </select>

        <input
          className="input"
          placeholder="Street or area"
          value={filters.street}
          onChange={setFilter('street')}
          aria-label="Street or area"
        />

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
              <Filter size={15} aria-hidden="true" /> {data ? `${data.total} matching reports` : 'Loading…'}
            </h2>
            <p className="card-sub">
              Sorted newest first. Open a record to verify, assign, update progress or log costs.
            </p>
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
              icon={ClipboardList}
              title="No reports match these filters"
              text="Change or clear the filters to see more of the queue."
            />
          )}

          {!loading && !error && data && data.items.length > 0 && (
            <ComplaintTable complaints={data.items} />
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
