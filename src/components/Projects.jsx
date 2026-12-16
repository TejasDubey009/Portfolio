import { useState } from 'react'
import { AnimatePresence, m as motion } from 'framer-motion'
import { projects } from '../data/site'
import ProjectModal from './ProjectModal'

const siteUrl = (project) => `${import.meta.env.BASE_URL}${project.liveUrl}`
const preview = (project, device) => `${import.meta.env.BASE_URL}previews/${project.slug}-${device}.webp`

// Each piece of the collage: where it lands and how far it turns.
const pieces = {
  desktop: { y: 34, rotate: -3 },
  phone: { y: 0, rotate: 5 },
  chip: (i) => ({ y: 0, rotate: [-4, 3, -2][i % 3] }),
}

function Collage({ project }) {
  const enter = (to, i) => ({
    initial: { opacity: 0, y: to.y + 18, rotate: 0, scale: 0.96 },
    animate: { opacity: 1, y: to.y, rotate: to.rotate, scale: 1 },
    exit: { opacity: 0, y: to.y - 8, transition: { duration: 0.15 } },
    transition: { duration: 0.32, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] },
  })

  return (
    <div className="made__collage" style={{ '--project-accent': project.accent, '--stage': project.stage }}>
      <motion.div className="made__browser" {...enter(pieces.desktop, 0)}>
        <div className="made__bar" aria-hidden="true">
          <i />
          <i />
          <i />
          <span>/{project.liveUrl}</span>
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

// A plain list of the five sites. Hovering a row fans out a collage of that
// site beside the list; clicking opens it live in the modal.
export default function Projects() {
  const [openSlug, setOpenSlug] = useState(null)
  const [peekSlug, setPeekSlug] = useState(null)
  const activeProject = projects.items.find((p) => p.slug === openSlug) ?? null
  const peek = projects.items.find((p) => p.slug === peekSlug) ?? null

  return (
    <section className="base-section made">
      <span className="anchor" id="projects" />

      <div className="made__grid">
        <div className="made__list">
          <h2 className="base-heading">
            {projects.heading} <span aria-hidden="true">{projects.glyph}</span>
          </h2>
          <ul onMouseLeave={() => setPeekSlug(null)}>
            {projects.items.map((project) => (
              <li className="made__item" key={project.slug} style={{ '--project-accent': project.accent, '--stage': project.stage }}>
                <button
                  type="button"
                  className={`made__row${peekSlug === project.slug ? ' is-peeking' : ''}`}
                  onMouseEnter={() => setPeekSlug(project.slug)}
                  onFocus={() => setPeekSlug(project.slug)}
                  onClick={() => setOpenSlug(project.slug)}
                  aria-haspopup="dialog"
                  aria-label={`Preview ${project.title} live`}
                >
                  <span className="made__thumb" aria-hidden="true">
                    <img src={preview(project, 'phone')} alt="" width="390" height="844" loading="lazy" decoding="async" />
                  </span>
                  <span className="made__text">
                    <b>{project.title}</b>
                    <span>{project.short}</span>
                  </span>
                </button>
                <a className="made__out" href={siteUrl(project)} target="_blank" rel="noreferrer" aria-label={`${projects.visitCta}: ${project.title}`}>
                  ↗
                </a>
              </li>
            ))}
          </ul>

          <p className="made__note">{projects.note}</p>
        </div>

        <div className="made__stage" aria-hidden="true">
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
        </div>
      </div>

      <AnimatePresence>
        {activeProject && (
          <ProjectModal project={activeProject} url={siteUrl(activeProject)} onClose={() => setOpenSlug(null)} />
        )}
      </AnimatePresence>
    </section>
  )
}
