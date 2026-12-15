import { Link } from 'react-router'
import { Lightbulb } from 'lucide-react'

export default function Logo({ to = '/', compact = false }) {
  return (
    <Link to={to} className="logo" aria-label="GlowFix home">
      <span className="logo-mark" aria-hidden="true">
        <Lightbulb size={20} strokeWidth={2.4} />
      </span>
      {!compact && (
        <span className="logo-text">
          Glow<span>Fix</span>
        </span>
      )}
    </Link>
  )
}
