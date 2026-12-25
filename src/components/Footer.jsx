import { useState } from 'react'
import { footer, images } from '../data/site'

const isExternal = (href) => href.startsWith('http') || href.startsWith('mailto:') || href.endsWith('.pdf')
const external = (href) => (isExternal(href) ? { target: '_blank', rel: 'noreferrer' } : {})

function Rocket() {
  return (
    <svg viewBox="0 0 120 150" aria-hidden="true">
      <g className="deal__rocket-body">
        <path d="M60 8c18 14 26 36 22 62l-10 14H48L38 70C34 44 42 22 60 8Z" fill="#fbf6ec" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
        <circle cx="60" cy="48" r="10" fill="#ff6a3d" stroke="currentColor" strokeWidth="3" />
        <path d="M40 66 24 88l20-4M80 66l16 22-20-4" fill="#ffe68a" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
        <path className="deal__rocket-flame" d="M50 86c2 12 6 18 10 24 4-6 8-12 10-24" fill="#ffb02e" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      </g>
      <path d="M14 142h92M30 142v-10h60v10" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default function Footer() {
  const { deal } = footer
  const [ticked, setTicked] = useState(() => new Set())
  const [flying, setFlying] = useState(false)

  const toggle = (item) =>
    setTicked((prev) => {
      const next = new Set(prev)
      if (next.has(item)) next.delete(item)
      else next.add(item)
      return next
    })

  return (
    <footer className="footer">
      <span className="anchor" id="contact" />

      <div className="page">
        <div className="deal">
          <div className="deal__about">
            <img className="deal__photo" src={images.profile} alt="" loading="lazy" />
            <h2 className="deal__heading">{deal.heading}</h2>
            {deal.text.map((line) => (
              <p key={line}>{line}</p>
            ))}
            <a className="deal__email" href={`mailto:${deal.email}`}>
              {deal.email}
            </a>
          </div>

          <div className="deal__look">
            <h3 className="deal__heading">{deal.lookingHeading}</h3>
            <ul>
              {deal.looking.map((item) => (
                <li key={item}>
                  <label className={ticked.has(item) ? 'is-ticked' : undefined}>
                    <input type="checkbox" checked={ticked.has(item)} onChange={() => toggle(item)} />
                    <span className="deal__box" aria-hidden="true">
                      <svg viewBox="0 0 20 20">
                        <path d="M4 10.5 8.5 15 16 5" />
                      </svg>
                    </span>
                    {item}
                  </label>
                </li>
              ))}
            </ul>
            <a className="deal__cta" href={deal.cta.href} {...external(deal.cta.href)}>
              {deal.cta.label}
            </a>
          </div>

          <button
            type="button"
            className={`deal__rocket${flying ? ' is-flying' : ''}`}
            onClick={() => setFlying(true)}
            onAnimationEnd={(e) => e.target.classList.contains('deal__rocket-body') && setFlying(false)}
            aria-label="Launch the rocket"
          >
            <Rocket />
            <span>{deal.rocket}</span>
          </button>
        </div>
      </div>

      <div className="ticker" aria-hidden="true">
        <div className="ticker__track">
          {[0, 1].map((copy) => (
            <span className="ticker__run" key={copy}>
              {footer.ticker.map((line) => (
                <span key={line}>
                  {line} <i>✦</i>
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>

      <p className="footer__signature" aria-hidden="true">
        Te<span className="hero__j">j</span>aswi
      </p>

      <div className="page">
        <nav className="footer__columns" aria-label="Footer">
          {footer.columns.map((column) => (
            <div key={column.heading}>
              <h3 className="footer__heading">{column.heading}</h3>
              {column.links.map((link) => (
                <a className="footer__link" href={link.href} key={link.label} {...external(link.href)}>
                  {link.label}
                </a>
              ))}
            </div>
          ))}
        </nav>

        <div className="footer__bottom">
          <p>
            {footer.copyright.prefix} {footer.copyright.year}
          </p>
          <p>{footer.credits.text}</p>
        </div>
      </div>
    </footer>
  )
}
