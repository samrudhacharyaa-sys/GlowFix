import { Link } from 'react-router'
import { Camera, MapPin } from 'lucide-react'
import { usePrefs, useT } from '../context/PrefsContext.jsx'
import { formatDate } from '../lib/format.js'
import { assetUrl } from '../lib/api.js'
import StatusBadge from './StatusBadge.jsx'

export default function ComplaintCard({ complaint, to, showCitizen = false }) {
  const t = useT()
  const { language } = usePrefs()

  return (
    <Link to={to} className="complaint-card">
      <div className="complaint-thumb">
        {complaint.photos?.[0] ? (
          <img src={assetUrl(complaint.photos[0])} alt="" loading="lazy" />
        ) : (
          <Camera size={20} aria-hidden="true" />
        )}
      </div>
      <div className="complaint-body">
        <h3>{complaint.title}</h3>
        <div className="complaint-meta">
          {showCitizen && complaint.citizenName && <span>{complaint.citizenName}</span>}
          <span>
            <MapPin size={12} aria-hidden="true" />
            {complaint.location?.address}
          </span>
          <span>{t(`category.${complaint.category}`)}</span>
          <span>{formatDate(complaint.createdAt, language)}</span>
        </div>
      </div>
      <div className="complaint-side">
        <StatusBadge status={complaint.status} />
        <span className="ref">{complaint.reference}</span>
      </div>
    </Link>
  )
}
