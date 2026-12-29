import { hero, images } from '../data/site'

const TABS = [
  ['Home', '#home'],
  ['Currently', '#cooking'],
  ['Recently made', '#projects'],
  ['Other works', '#elsewhere'],
  ['Find me', '#find-me'],
  ['About', '#about'],
]

// The first thing on the computer: tabs to every section, then photo, name and role.
export default function ScreenHero() {
  return (
    <>
      <nav className="screen-tabs" aria-label="Sections">
        {TABS.map(([label, href]) => (
          <a key={href} href={href}>
            {label}
          </a>
        ))}
      </nav>
      <header className="screen-hero">
        <span className="anchor" id="home" />
        <div className="hero__content">
          <div className="hero__photo">
            <img src={images.profile} alt="Tejaswi Dubey" width="150" height="150" />
          </div>
          <h1 className="hero__name">
            {/* Mrs Saint Delafield's j reads as an f, so that one letter borrows a sister font's j. */}
            {hero.name.split(/(j)/).map((s, i) => (s === 'j' ? <span key={i} className="hero__j">j</span> : s))}
          </h1>
          <p className="hero__title">{hero.title}</p>
          <p className="hero__subtitle">{hero.subtitle}</p>
          <p className="hero__lede">{hero.lede}</p>
        </div>
      </header>
    </>
  )
}
