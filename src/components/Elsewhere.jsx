import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, m as motion } from 'framer-motion'
import { elsewhere } from '../data/site'

const LINK = 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'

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

// "Other work": where else to find me, two cards to a row.
export default function Elsewhere() {
  return (
    <section className="base-section elsewhere">
      <span className="anchor" id="elsewhere" />
      <h2 className="base-heading">
        {elsewhere.heading} <span aria-hidden="true">{elsewhere.glyph}</span>
      </h2>

      <ul className="elsewhere__grid">
        {elsewhere.items.map((item, i) => (
          <motion.li
            key={item.title}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.4, delay: (i % 2) * 0.06 }}
          >
            <a className="elsewhere__card" href={item.href} target="_blank" rel="noreferrer">
              <span className="elsewhere__thumb" aria-hidden="true">
                <span className="elsewhere__mark" style={{ background: item.color }}>
                  {item.mark}
                </span>
              </span>
              <span className="elsewhere__body">
                <b>{item.title}</b>
                <small>{item.meta}</small>
                <span className="elsewhere__rule" aria-hidden="true" />
                <span className="elsewhere__text">{item.text}</span>
                <svg className="elsewhere__link" viewBox="0 0 24 24" aria-hidden="true">
                  <path d={LINK} />
                </svg>
              </span>
            </a>
          </motion.li>
        ))}
      </ul>

      <p className="elsewhere__email">
        Prefer email? <a href={`mailto:${elsewhere.email}`}>{elsewhere.email}</a>
        <CopyEmail email={elsewhere.email} />
      </p>
    </section>
  )
}
