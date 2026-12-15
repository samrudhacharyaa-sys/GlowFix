import { Link } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { usePrefs } from '../context/PrefsContext.jsx'

export default function NotFound() {
  const { t } = usePrefs()

  return (
    <div className="not-found">
      <span className="nf-code" aria-hidden="true">
        404
      </span>
      <h1>{t('notFound.title')}</h1>
      <p className="page-sub">{t('notFound.text')}</p>
      <Link to="/" className="btn btn-primary" style={{ marginTop: 12 }}>
        <ArrowLeft size={16} />
        {t('notFound.cta')}
      </Link>
    </div>
  )
}
