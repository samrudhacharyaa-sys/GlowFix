import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Clock3, MapPin, Wrench } from 'lucide-react'
import { api } from '../lib/api.js'
import { formatDate } from '../lib/format.js'
import StatusBadge from '../components/StatusBadge.jsx'
import EmptyState from '../components/EmptyState.jsx'
import Spinner from '../components/Spinner.jsx'

export default function TechnicianJobs() {
  const [summary, setSummary] = useState(null)
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([api('/technician/summary'), api('/technician/jobs?limit=50')])
      .then(([summaryData, jobData]) => {
        if (cancelled) return
        setSummary(summaryData)
        setJobs(jobData.items || [])
      })
      .catch((requestError) => {
        if (cancelled) return
        setError(requestError.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <>
      <header className="tech-head">
        <div>
          <span className="eyebrow">Field jobs</span>
          <h1>My assigned repairs</h1>
          <p>Only jobs assigned to you appear here. Update progress after each site visit.</p>
        </div>
      </header>

      {summary && (
        <div className="tech-summary">
          <div>
            <strong>{summary.assigned}</strong>
            <span>Assigned</span>
          </div>
          <div>
            <strong>{summary.inProgress}</strong>
            <span>In progress</span>
          </div>
          <div>
            <strong>{summary.resolved}</strong>
            <span>Resolved</span>
          </div>
          <div>
            <strong>{summary.overdue}</strong>
            <span>Past target date</span>
          </div>
        </div>
      )}

      {loading && <Spinner />}

      {!loading && error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && jobs.length === 0 && (
        <EmptyState
          icon={Wrench}
          title="No jobs assigned yet"
          text="The control room assigns work to you. Pull to refresh after a new assignment."
        />
      )}

      {!loading && !error && jobs.length > 0 && (
        <div className="tech-jobs">
          {jobs.map((job) => (
            <Link key={job.id} to={`/technician/jobs/${job.id}`} className="tech-job">
              <div className="tech-job-top">
                <span className="tech-job-ref">{job.reference}</span>
                <StatusBadge status={job.status} />
              </div>
              <h2>{job.title}</h2>
              <div className="tech-job-meta">
                <span>
                  <MapPin size={13} aria-hidden="true" />
                  {job.location?.address}
                </span>
                {job.poleNumber && <span>Pole {job.poleNumber}</span>}
                {job.targetRepairDate && (
                  <span>
                    <Clock3 size={13} aria-hidden="true" />
                    Target {formatDate(job.targetRepairDate)}
                  </span>
                )}
              </div>
              <span className={`chip chip-${String(job.priority || 'Medium').toLowerCase()}`}>
                {job.priority || 'Medium'} priority
              </span>
            </Link>
          ))}
        </div>
      )}
    </>
  )
}
