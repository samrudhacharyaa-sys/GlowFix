import { useEffect, useId, useRef, useState } from 'react'
import { Check, Languages } from 'lucide-react'
import { usePrefs } from '../context/PrefsContext.jsx'
import { LANGUAGES } from '../i18n.js'

export default function LanguageMenu({ className = '', align = 'right', label }) {
  const { t, language, setLanguage } = usePrefs()
  const [open, setOpen] = useState(false)
  const wrapRef = useRef(null)
  const buttonRef = useRef(null)
  const listId = useId()

  const current = LANGUAGES.find((item) => item.code === language) || LANGUAGES[0]

  useEffect(() => {
    if (!open) return undefined

    const onPointerDown = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) setOpen(false)
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const choose = (code) => {
    setLanguage(code)
    setOpen(false)
    buttonRef.current?.focus()
  }

  return (
    <div className={`lang-menu ${className}`.trim()} ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="lang-btn"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={label || t('common.language')}
        title={label || t('common.language')}
      >
        <Languages size={16} aria-hidden="true" />
        <span className="lang-btn-label">{current.native}</span>
      </button>

      {open && (
        <div
          className={`lang-menu-panel${align === 'left' ? ' align-left' : ''}`}
          id={listId}
          role="menu"
          aria-label={t('common.language')}
        >
          <div className="lang-menu-head">{t('common.language')}</div>
          {LANGUAGES.map((item) => {
            const active = item.code === language
            return (
              <button
                key={item.code}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                className={`lang-menu-item${active ? ' active' : ''}`}
                onClick={() => choose(item.code)}
                lang={item.code}
              >
                <span className="lang-menu-native">{item.native}</span>
                <span className="lang-menu-name">{item.name}</span>
                {active ? <Check size={15} aria-hidden="true" /> : null}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
