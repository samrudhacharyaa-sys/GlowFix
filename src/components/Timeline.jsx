import { usePrefs, useT } from '../context/PrefsContext.jsx'
import { formatDateTime, statusTone } from '../lib/format.js'

export default function Timeline({ history }) {
  const t = useT()
  const { language } = usePrefs()

  if (!history?.length) return null

  return (
    <ol className="timeline">
      {history.map((entry, index) => (
        <li key={`${entry.at}-${index}`} className={`timeline-item is-${statusTone(entry.status)}`}>
          <span className="timeline-dot" aria-hidden="true" />
          <div className="timeline-head">
            <strong>{t(`status.${entry.status}`)}</strong>
            <time dateTime={entry.at}>{formatDateTime(entry.at, language)}</time>
          </div>
          {entry.note && <p>{entry.note}</p>}
          {entry.changedBy && (
            <div className="timeline-by">
              {entry.changedByRole === 'admin'
                ? t('details.assignedTo', { name: entry.changedBy })
                : `${t('details.citizen')}: ${entry.changedBy}`}
            </div>
          )}
        </li>
      ))}
    </ol>
  )
}
