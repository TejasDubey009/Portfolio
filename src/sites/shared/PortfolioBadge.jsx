import './badge.css'

// The one link back to the portfolio. Inside the room's computer it is the only way back, so it always shows.
export default function PortfolioBadge() {
  return (
    <a className="portfolio-badge" href={`${import.meta.env.BASE_URL}screen/#elsewhere`}>
      <span aria-hidden="true">←</span>
      <span>
        Concept site by <b>Tejaswi Dubey</b>
      </span>
    </a>
  )
}
