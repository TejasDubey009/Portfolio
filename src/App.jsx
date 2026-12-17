import { useEffect } from 'react'
import { MotionConfig } from 'framer-motion'
import Hero from './components/Hero'
import Cooking from './components/Cooking'
import Projects from './components/Projects'
import Elsewhere from './components/Elsewhere'
import AboutNote from './components/AboutNote'

// The base page: desk hero, what I'm cooking, recent work, other work, about.
// Nav, About (cards), Expertise, DoodleRails and Footer are kept in
// src/components, ready to be layered back on top of this base.
export default function App() {
  // Anchors only exist once React has painted, so a deep link like /#projects
  // (the sample sites link back there) is resolved after mount.
  useEffect(() => {
    const { hash } = window.location
    if (!hash) return undefined
    const go = () => requestAnimationFrame(() => document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' }))
    if (document.readyState === 'complete') {
      go()
      const timer = setTimeout(go, 300)
      return () => clearTimeout(timer)
    }
    window.addEventListener('load', go, { once: true })
    return () => window.removeEventListener('load', go)
  }, [])

  // Away from the tab, the title says so and the favicon dims; both return.
  useEffect(() => {
    const icon = document.querySelector('link[rel="icon"]')
    const { title } = document
    const bright = icon?.href
    let dim = null
    fetch(bright)
      .then((r) => r.text())
      .then((svg) => {
        dim = `data:image/svg+xml,${encodeURIComponent(svg.replace('<svg', '<svg opacity="0.35"'))}`
      })
      .catch(() => {})
    const onChange = () => {
      const away = document.hidden
      document.title = away ? '✦ still here, come back soon' : title
      if (icon && dim) icon.href = away ? dim : bright
    }
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [])

  return (
    <MotionConfig reducedMotion="user">
      <main className="base">
        <Hero />
        <Cooking />
        <Projects />
        <Elsewhere />
        <AboutNote />
      </main>
    </MotionConfig>
  )
}
