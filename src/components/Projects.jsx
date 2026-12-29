import { useState } from 'react'
import { AnimatePresence, m as motion, useMotionValue, useSpring } from 'framer-motion'

// The sample sites are part of this one. Anything else has its own domain and opens in a new tab: it may refuse to load inside the room's computer.
const isExternal = (project) => project.liveUrl.startsWith('https://')
const siteUrl = (project) => (isExternal(project) ? project.liveUrl : `${import.meta.env.BASE_URL}${project.liveUrl}`)
const preview = (project, device) => `${import.meta.env.BASE_URL}previews/${project.slug}-${device}.webp`

// Each piece of the collage: where it lands and how far it turns.
const pieces = {
  desktop: { y: 34, rotate: -3 },
  phone: { y: 0, rotate: 5 },
  chip: (i) => ({ y: 0, rotate: [-4, 3, -2][i % 3] }),
}

function Collage({ project }) {
  const enter = (to, i) => ({
    initial: { opacity: 0, y: to.y + 18, rotate: 0, scale: 0.96, filter: 'blur(4px)' },
    animate: { opacity: 1, y: to.y, rotate: to.rotate, scale: 1, filter: 'blur(0px)' },
    exit: { opacity: 0, y: to.y - 8, filter: 'blur(3px)', transition: { duration: 0.15 } },
    transition: { duration: 0.32, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] },
  })

  return (
    <div className="made__collage" style={{ '--project-accent': project.accent, '--stage': project.stage }}>
      <motion.div className="made__browser" {...enter(pieces.desktop, 0)}>
        <div className="made__bar" aria-hidden="true">
          <i />
          <i />
          <i />
          <span>{isExternal(project) ? new URL(project.liveUrl).host : `/${project.liveUrl}`}</span>
        </div>
        <img src={preview(project, 'desktop')} alt="" width="1200" height="800" decoding="async" />
      </motion.div>

      <motion.div className="made__phone" {...enter(pieces.phone, 1)}>
        <img src={preview(project, 'phone')} alt="" width="390" height="844" decoding="async" />
      </motion.div>

      <div className="made__chips">
        {[project.industry, ...project.build.slice(0, 3)].map((chip, i) => (
          <motion.span className="made__chip" key={chip} {...enter(pieces.chip(i), 2 + i)}>
            {chip}
          </motion.span>
        ))}
      </div>

      <motion.span className="made__sticker" {...enter({ y: 0, rotate: -8 }, 6)}>
        Try it live ↗
      </motion.span>
    </div>
  )
}

// A plain list of sites, used for "Recently made" and "Other works". Hovering a row fans out a
// collage of that site beside the list; clicking a row goes straight to the live site.
export default function Projects({ id, projects }) {
  const [peekSlug, setPeekSlug] = useState(null)
  const peek = projects.items.find((p) => p.slug === peekSlug) ?? null
  // A ring that glides to whichever row is being looked at.
  const [ring, setRing] = useState({ y: 0, h: 0 })
  const look = (e, slug) => {
    const row = e.currentTarget.parentElement
    setRing({ y: row.offsetTop, h: row.offsetHeight })
    setPeekSlug(slug)
  }
  // The collage drifts a little after the cursor, on a lagging spring.
  const spring = { stiffness: 120, damping: 20, mass: 0.6 }
  const driftX = useSpring(useMotionValue(0), spring)
  const driftY = useSpring(useMotionValue(0), spring)
  const drift = (e) => {
    const box = e.currentTarget.getBoundingClientRect()
    driftX.set(((e.clientX - box.left) / box.width - 0.5) * 24)
    driftY.set(((e.clientY - box.top) / box.height - 0.5) * 24)
  }

  return (
    <section className="base-section made">
      <span className="anchor" id={id} />

      <div className="made__grid" onMouseMove={drift}>
        <div className="made__list">
          <h2 className="base-heading">
            {projects.heading} <span aria-hidden="true">{projects.glyph}</span>
          </h2>
          <ul className={peek ? 'is-looking' : undefined} onMouseLeave={() => setPeekSlug(null)}>
            <motion.li
              className="made__ring"
              aria-hidden="true"
              initial={false}
              animate={{ y: ring.y, height: ring.h, opacity: peek ? 1 : 0 }}
              transition={{ type: 'spring', stiffness: 380, damping: 34, opacity: { duration: 0.2 } }}
            />
            {projects.items.map((project, i) => (
              <li className={`made__item${peekSlug === project.slug ? ' is-current' : ''}`} key={project.slug} style={{ '--project-accent': project.accent, '--stage': project.stage }}>
                <a
                  className={`made__row${peekSlug === project.slug ? ' is-peeking' : ''}`}
                  href={siteUrl(project)}
                  {...(isExternal(project) && { target: '_blank', rel: 'noreferrer' })}
                  onMouseEnter={(e) => look(e, project.slug)}
                  onFocus={(e) => look(e, project.slug)}
                  onClick={(e) => {
                    // On touch screens wide enough to show the collage, the
                    // first tap shows it and the second tap opens the site.
                    const touch = window.matchMedia('(hover: none) and (min-width: 1025px)').matches
                    if (touch && peekSlug !== project.slug) {
                      e.preventDefault()
                      look(e, project.slug)
                    }
                  }}
                >
                  <span className="made__thumb" aria-hidden="true">
                    <img src={preview(project, 'phone')} alt="" width="390" height="844" loading="lazy" decoding="async" />
                  </span>
                  <span className="made__text">
                    <b>{project.title}</b>
                    <span>{project.short}</span>
                  </span>
                </a>
                <span className="made__num" aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <a className="made__out" href={siteUrl(project)} target="_blank" rel="noreferrer" aria-label={`${projects.visitCta}: ${project.title}`}>
                  <span className="made__arrow">
                    <i>↗</i>
                    <i>↗</i>
                  </span>
                </a>
              </li>
            ))}
          </ul>

          {projects.note && <p className="made__note">{projects.note}</p>}
        </div>

        <motion.div className="made__stage" aria-hidden="true" style={{ x: driftX, y: driftY }}>
          <AnimatePresence mode="wait">
            {peek ? (
              <Collage project={peek} key={peek.slug} />
            ) : (
              <motion.p
                className="made__hint"
                key="hint"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
              >
                {projects.hint}
              </motion.p>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  )
}
