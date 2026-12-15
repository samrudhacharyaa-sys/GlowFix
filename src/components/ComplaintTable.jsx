import { Link } from 'react-router'
import { Eye } from 'lucide-react'
import { usePrefs } from '../context/PrefsContext.jsx'
import { formatDate, initials } from '../lib/format.js'
import StatusBadge from './StatusBadge.jsx'

/* Control room complaint table: adds the administrative priority and review
   state that citizens never see. */
const REVIEW_LABEL = {
  pending: 'Awaiting review',
  verified: 'Verified',
  rejected: 'Rejected',
  duplicate: 'Duplicate',
}

export default function ComplaintTable({ complaints }) {
  const { language } = usePrefs()

  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>Citizen</th>
            <th>Fault</th>
            <th>Location</th>
            <th>Priority</th>
            <th>Review</th>
            <th>Status</th>
            <th>Reported</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {complaints.map((complaint) => {
            const review = complaint.review?.status || 'pending'
            return (
              <tr key={complaint.id}>
                <td>
                  <div className="cell-person">
                    <span className="avatar" aria-hidden="true">
                      {initials(complaint.citizenName)}
                    </span>
                    <div>
                      <span className="cell-title">{complaint.citizenName}</span>
                      <span className="cell-sub">{complaint.reference}</span>
                    </div>
                  </div>
                </td>
                <td>
                  <span className="cell-title">{complaint.title}</span>
                  <span className="cell-sub">{complaint.category}</span>
                </td>
                <td>
                  <span className="cell-title">{complaint.location?.address}</span>
                  <span className="cell-sub">
                    {complaint.location?.street ? `${complaint.location.street} · ` : ''}
                    {complaint.location?.ward || 'No ward'}
                    {complaint.poleNumber ? ` · ${complaint.poleNumber}` : ''}
                  </span>
                </td>
                <td>
                  <span className={`chip chip-${(complaint.priority || 'Medium').toLowerCase()}`}>
                    {complaint.priority || 'Medium'}
                  </span>
                </td>
                <td>
                  <span className={`review-tag review-${review}`}>
                    {REVIEW_LABEL[review] || review}
                  </span>
                </td>
                <td>
                  <StatusBadge status={complaint.status} />
                </td>
                <td>
                  <span className="cell-sub">{formatDate(complaint.createdAt, language)}</span>
                </td>
                <td>
                  <div className="table-actions">
                    <Link to={`/admin/complaints/${complaint.id}`} className="btn btn-outline btn-sm">
                      <Eye size={14} />
                      Open
                    </Link>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
