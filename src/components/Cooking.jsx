import { cooking } from '../data/site'

// What is on the stove right now: one short note under the hero.
export default function Cooking() {
  return (
    <section className="base-section cooking">
      <span className="anchor" id="cooking" />
      <h2 className="base-heading">
        {cooking.heading} <span aria-hidden="true">☺︎</span>
      </h2>
      <p className="cooking__line">
        {cooking.intro}{' '}
        <span className="cooking__name">
          <span className="cooking__sticker" aria-hidden="true">
            ✦
          </span>
          {cooking.name}
        </span>
        .
      </p>
      <p className="cooking__text">{cooking.text}</p>
      <p className="cooking__text">{cooking.outro}</p>
    </section>
  )
}
