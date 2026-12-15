import { Inbox } from 'lucide-react'

export default function EmptyState({ icon: Icon = Inbox, title, text, action }) {
  return (
    <div className="empty">
      <span className="empty-icon" aria-hidden="true">
        <Icon size={24} />
      </span>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  )
}
