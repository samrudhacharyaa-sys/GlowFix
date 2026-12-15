import { Loader2 } from 'lucide-react'
import { useT } from '../context/PrefsContext.jsx'

export default function Spinner({ label }) {
  const t = useT()
  return (
    <div className="loader">
      <Loader2 className="spinner" size={28} aria-hidden="true" style={{ border: 0, animation: 'spin 0.9s linear infinite' }} />
      <span>{label || t('common.loading')}</span>
    </div>
  )
}

export function FullPageLoader() {
  return (
    <div className="full-loader">
      <div className="loader">
        <span className="spinner" aria-hidden="true" />
      </div>
    </div>
  )
}
