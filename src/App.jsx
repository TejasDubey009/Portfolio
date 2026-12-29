import { useEffect } from 'react'
import { MotionConfig } from 'framer-motion'
import ScreenHero from './components/ScreenHero'
import Cooking from './components/Cooking'
import Projects from './components/Projects'
import Elsewhere from './components/Elsewhere'
import AboutNote from './components/AboutNote'
import { otherWorks, projects } from './data/site'

// What is on the room's computer: who I am, what I'm cooking, recent work, other work, where to find me, about.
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
        <ScreenHero />
        <Cooking />
        <Projects id="projects" projects={projects} />
        <Projects id="elsewhere" projects={otherWorks} />
        <Elsewhere />
        <AboutNote />
      </main>
    </MotionConfig>
  )
}
