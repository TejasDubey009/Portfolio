import { aboutNote } from '../data/site'

const external = (href) => (href.startsWith('#') ? {} : { target: '_blank', rel: 'noreferrer' })

// The quiet About block that closes the page, with a line of links under it.
export default function AboutNote() {
  return (
    <section className="base-section about-note">
      <span className="anchor" id="about" />
      <span className="anchor" id="contact" />
      <h2 className="base-heading about-note__heading">
        {aboutNote.heading} <span aria-hidden="true">⌘</span>
      </h2>
      {aboutNote.paragraphs.map((paragraph) => (
        <p className="about-note__text" key={paragraph}>
          {paragraph}
        </p>
      ))}
      <p className="about-note__links">
        {aboutNote.links.map((link, i) => (
          <span key={link.label}>
            {i > 0 && <span aria-hidden="true"> | </span>}
            <a href={link.href} {...external(link.href)}>
              {link.label}
            </a>
          </span>
        ))}
      </p>
    </section>
  )
}
