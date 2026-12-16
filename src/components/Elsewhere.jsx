import { m as motion } from 'framer-motion'
import { elsewhere } from '../data/site'

const LINK = 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'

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
    </section>
  )
}
