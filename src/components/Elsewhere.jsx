import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, m as motion } from 'framer-motion'
import { elsewhere } from '../data/site'

// Copies the email, then confirms with a drawn tick and "Copied" for 2s.
// If the clipboard is blocked, it opens the mail app instead.
function CopyEmail({ email }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email)
    } catch {
      window.location.href = `mailto:${email}`
      return
    }
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 2000)
  }

  return (
    <button type="button" className={`copy${copied ? ' is-done' : ''}`} onClick={copy}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <AnimatePresence initial={false} mode="wait">
          {copied ? (
            <motion.path
              key="tick"
              d="M5 12.5l4.5 4.5L19 7.5"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
            />
          ) : (
            <motion.path
              key="copy"
              d="M9 9h10v10H9zM5 15V5h10"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.15 }}
            />
          )}
        </AnimatePresence>
      </svg>
      <span className="copy__label">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={copied ? 'done' : 'copy'}
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '-100%', opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            {copied ? 'Copied' : 'Copy email'}
          </motion.span>
        </AnimatePresence>
      </span>
      <span className="sr-only" aria-live="polite">
        {copied ? 'Email copied' : ''}
      </span>
    </button>
  )
}

// "Find me": where else I am, four small cards.
export default function Elsewhere() {
  return (
    <section className="base-section elsewhere">
      <span className="anchor" id="find-me" />
      <h2 className="base-heading">
        {elsewhere.heading} <span aria-hidden="true">{elsewhere.glyph}</span>
      </h2>

      <ul className="elsewhere__grid">
        {elsewhere.items.map((item) => (
          <li key={item.title}>
            <a className="elsewhere__card" href={item.href} target="_blank" rel="noreferrer">
              <span className="elsewhere__mark" style={{ background: item.color }} aria-hidden="true">
                {item.mark}
              </span>
              <span className="elsewhere__body">
                <b>{item.title}</b>
                <small>{item.text}</small>
              </span>
            </a>
          </li>
        ))}
      </ul>

      <p className="elsewhere__email">
        Prefer email? <a href={`mailto:${elsewhere.email}`}>{elsewhere.email}</a>
        <CopyEmail email={elsewhere.email} />
      </p>
    </section>
  )
}
