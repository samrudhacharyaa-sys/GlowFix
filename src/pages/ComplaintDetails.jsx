import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, Calendar, MapPin, Wrench } from 'lucide-react'
import { usePrefs } from '../context/PrefsContext.jsx'
import { api, assetUrl } from '../lib/api.js'
import { formatDate, formatDateTime, formatDuration } from '../lib/format.js'
import StatusBadge from '../components/StatusBadge.jsx'
import Timeline from '../components/Timeline.jsx'
import EmptyState from '../components/EmptyState.jsx'
import Spinner from '../components/Spinner.jsx'

export default function ComplaintDetails() {
  const { id } = useParams()
  const { t, language } = usePrefs()
  const [complaint, setComplaint] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    api(`/complaints/${id}`)
      .then((data) => {
        if (!cancelled) setComplaint(data.complaint)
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
  }, [id])

  if (loading) return <Spinner />

  if (error || !complaint) {
    return (
      <EmptyState
        title={t('details.notFound')}
        text={error || t('details.notFoundText')}
        action={
          <Link to="/complaints" className="btn btn-primary btn-sm">
            <ArrowLeft size={15} />
            {t('details.backToComplaints')}
          </Link>
        }
      />
    )
  }

  const resolvedHours = complaint.resolvedAt
    ? (new Date(complaint.resolvedAt) - new Date(complaint.createdAt)) / 36e5
    : null

  return (
    <>
      <Link to="/complaints" className="btn btn-ghost btn-sm" style={{ marginBottom: 14 }}>
        <ArrowLeft size={15} />
        {t('details.backToComplaints')}
      </Link>

      <div className="detail-hero">
        <div className="detail-hero-top">
          <div>
            <span className="ref">
              {t('details.reference')}: {complaint.reference}
            </span>
            <h1>{complaint.title}</h1>
            <div className="detail-meta">
              <span>
                <Calendar size={13} aria-hidden="true" />
                {t('details.reportedOn')} {formatDate(complaint.createdAt, language)}
              </span>
              <span>
                <MapPin size={13} aria-hidden="true" />
                {complaint.location?.address}
              </span>
              <span>
                <Wrench size={13} aria-hidden="true" />
                {t(`category.${complaint.category}`)}
              </span>
            </div>
          </div>
          <StatusBadge status={complaint.status} />
        </div>
      </div>

      <div className="detail-grid">
        <div className="dash-col">
          <section className="card">
            <div className="detail-section">
              <h2>{t('details.description')}</h2>
              <p className="body-text">{complaint.description}</p>
            </div>

            <div className="detail-section">
              <h2>{t('details.photos')}</h2>
              {complaint.photos?.length ? (
                <div className="photo-grid">
                  {complaint.photos.map((photo) => (
                    <a key={photo} href={assetUrl(photo)} target="_blank" rel="noreferrer">
                      <img src={assetUrl(photo)} alt={complaint.title} loading="lazy" />
                    </a>
                  ))}
                </div>
              ) : (
                <p className="muted">{t('details.noPhotos')}</p>
              )}
            </div>
          </section>

          <section className="card">
            <div className="detail-section">
              <h2>{t('details.adminNote')}</h2>
              <p className="body-text">
                {complaint.adminNote ? complaint.adminNote : t('admin.noNote')}
              </p>
            </div>
          </section>
        </div>

        <div className="dash-col">
          <section className="card">
            <div className="detail-section">
              <h2>{t('details.timeline')}</h2>
              <p className="card-sub" style={{ marginBottom: 16 }}>
                {t('details.timelineText')}
              </p>
              <Timeline history={complaint.statusHistory} />
            </div>
          </section>

          <section className="card">
            <div className="detail-section">
              <h2>{t('details.location')}</h2>
              <dl className="info-list">
                <div>
                  <dt>{t('details.location')}</dt>
                  <dd>{complaint.location?.address}</dd>
                </div>
                <div>
                  <dt>{t('details.landmark')}</dt>
                  <dd>{complaint.location?.landmark || t('common.notProvided')}</dd>
                </div>
                <div>
                  <dt>{t('details.ward')}</dt>
                  <dd>{complaint.location?.ward || t('common.notProvided')}</dd>
                </div>
                <div>
                  <dt>{t('details.lastUpdated')}</dt>
                  <dd>{formatDateTime(complaint.updatedAt, language)}</dd>
                </div>
                {resolvedHours !== null && (
                  <div>
                    <dt>{t('dash.resolved')}</dt>
                    <dd>
                      {t('details.resolvedIn', { hours: formatDuration(Math.round(resolvedHours)) })}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          </section>
        </div>
      </div>
    </>
  )
}
