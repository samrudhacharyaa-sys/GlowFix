import { useT } from '../context/PrefsContext.jsx'

const SIZE = 176
const STROKE = 20
const RADIUS = (SIZE - STROKE) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

export function DonutChart({ segments, total, centerLabel }) {
  let offset = 0

  return (
    <div className="donut">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`${centerLabel}: ${total}`}>
        <circle
          className="donut-track"
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          strokeWidth={STROKE}
        />
        {segments.map((segment) => {
          const length = total > 0 ? (segment.value / total) * CIRCUMFERENCE : 0
          const circle = (
            <circle
              key={segment.label}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              stroke={segment.color}
              strokeWidth={STROKE}
              strokeDasharray={`${length} ${CIRCUMFERENCE - length}`}
              strokeDashoffset={-offset}
              transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
              className="donut-seg"
            />
          )
          offset += length
          return circle
        })}
      </svg>
      <div className="donut-center">
        <strong>{total}</strong>
        <span>{centerLabel}</span>
      </div>
    </div>
  )
}

export function StatusChart({ pending, inProgress, resolved }) {
  const t = useT()
  const total = pending + inProgress + resolved
  const segments = [
    { label: t('status.Pending'), value: pending, color: 'var(--amber)' },
    { label: t('status.In Progress'), value: inProgress, color: 'var(--blue)' },
    { label: t('status.Resolved'), value: resolved, color: 'var(--green)' },
  ]

  return (
    <div className="status-chart">
      <DonutChart segments={segments} total={total} centerLabel={t('dash.totalComplaints')} />
      <ul className="donut-legend">
        {segments.map((segment) => (
          <li key={segment.label}>
            <span className="swatch" style={{ background: segment.color }} aria-hidden="true" />
            <span>{segment.label}</span>
            <span className="legend-pct">
              {total ? Math.round((segment.value / total) * 100) : 0}%
            </span>
            <span className="legend-value">{segment.value}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function BarChart({ data }) {
  const max = Math.max(1, ...data.map((item) => item.value))

  return (
    <div className="bars" role="img" aria-label={data.map((item) => `${item.label}: ${item.value}`).join(', ')}>
      {data.map((item) => (
        <div className="bar-col" key={item.label}>
          <div className="bar-track">
            <div
              className="bar-fill"
              style={{ height: `${Math.max(3, (item.value / max) * 100)}%` }}
              title={`${item.label}: ${item.value}`}
            />
          </div>
          <span className="bar-value">{item.value}</span>
          <span className="bar-label">{item.label}</span>
        </div>
      ))}
    </div>
  )
}
