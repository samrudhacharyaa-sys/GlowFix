import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useT } from '../context/PrefsContext.jsx'

export default function Pagination({ page, totalPages, total, onChange }) {
  const t = useT()
  if (!total) return null

  return (
    <div className="pagination">
      <span>
        {t('common.page') || 'Page'} {page} {t('common.of')} {totalPages} · {total} {t('common.results')}
      </span>
      <div className="pagination-actions">
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
        >
          <ChevronLeft size={15} />
          {t('common.previous')}
        </button>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => onChange(page + 1)}
          disabled={page >= totalPages}
        >
          {t('common.next')}
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  )
}
