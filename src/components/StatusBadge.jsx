import { useT } from '../context/PrefsContext.jsx'
import { statusTone } from '../lib/format.js'

export default function StatusBadge({ status, withDot = true }) {
  const t = useT()
  return (
    <span className={`badge badge-${statusTone(status)}`}>
      {withDot && <span className="dot" aria-hidden="true" />}
      {t(`status.${status}`)}
    </span>
  )
}
