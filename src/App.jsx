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
