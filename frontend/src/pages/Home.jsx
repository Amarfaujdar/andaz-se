import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { CirclePlay, Upload } from 'lucide-react'
import kitchen from '../assets/kitchen.webp'
import LocalStatus from '../components/LocalStatus'
import Cookbook from '../components/Cookbook'
import VideoPreview from '../components/VideoPreview'
import Walkthrough from '../components/Walkthrough'
import useHealth from '../hooks/useHealth'

export default function Home() {
  const [dialog, setDialog] = useState(null)
  const { hash } = useLocation()
  const health = useHealth()
  const cloud = health.result?.mode === 'aws' ? health.result : null
  const showExample = () => setDialog('example')

  return (
    <div id="home">
      <header>
        <div className="wrap header-row">
          <Link className="brand" to="/" onClick={() => window.scrollTo(0, 0)}>
            <img src="/bowl.svg" alt="" width="44" height="40" />
            <span>Andaaz <i>Se</i></span>
          </Link>
          <nav aria-label="Main">
            <a href="#home" aria-current={hash !== '#recipes' ? 'location' : undefined}>Home</a>
            <button onClick={showExample}>How it works</button>
            <a href="#recipes" aria-current={hash === '#recipes' ? 'location' : undefined}>Family recipes</a>
          </nav>
          <LocalStatus {...health} />
        </div>
      </header>
      <main className="wrap">
        <section aria-labelledby="tagline" className="hero">
          <div className="intro">
            <p className="eyebrow flex items-center gap-3">
              <svg viewBox="0 0 47 27" aria-hidden="true" width="42" fill="currentColor">
                <path d="M1 24Q21 20 44 4Q29 18 1 26Z M12 22Q2 19 2 12Q12 13 12 22 M23 17Q12 15 14 5Q23 8 23 17 M32 12Q26 6 31 0Q36 4 32 12 M12 22Q23 20 27 25Q19 29 12 22 M26 16Q37 11 41 17Q33 21 26 16 M36 10Q39 1 47 2Q45 9 36 10" />
              </svg>
              A digital family cookbook
            </p>
            <h1 id="tagline" lang="hi-Latn">
              Dadi ke andaaz ko,<br />
              <em>agli peedhi tak.
                <svg viewBox="0 0 254 15" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M1 13C37 2 190-6 251 8Q256 11 251 12C172 4 65 7 1 15Z"/>
                </svg>
              </em>
            </h1>
            <p className="description">
              Turn family cooking videos into step-by-step recipes that keep every gesture, little tip, and “thoda sa” alive.
            </p>
            <div className="hero-actions">
              <button className="primary" onClick={() => setDialog('video')}>
                <Upload size={20} aria-hidden="true" /> Choose a video
              </button>
              <button className="secondary" onClick={showExample}>
                <CirclePlay size={22} strokeWidth={1.8} aria-hidden="true" /> How it works
              </button>
            </div>
          </div>
          <figure className="kitchen">
            <img className="hero-image" fetchPriority="high" src={kitchen} width="1440" height="960"
              alt="Dadi and her granddaughter smiling as they stir a steaming kadai together" />
            <svg viewBox="0 0 60 58" className="rays" fill="currentColor" aria-hidden="true">
              <path d="M6 27Q3 24 9 5C11-2 18 0 16 6Q12 22 6 27M22 34C21 30 42 5 46 11Q52 16 22 34M32 50Q33 46 54 43C60 43 60 49 55 50Q36 52 32 50" />
            </svg>
            <figcaption lang="hi-Latn">
              “Bas itna sa ghee...”
              <svg viewBox="0 0 40 36" width="30" aria-hidden="true">
                <path d="M16 34C14 27-6 10 3 5C10 0 16 14 17 16C20 7 28-3 35 2C47 10 18 32 16 34Z" fill="currentColor" />
              </svg>
            </figcaption>
          </figure>
        </section>
        <div className="divider" aria-hidden="true">
          <svg width="34" height="28" viewBox="0 0 34 28" fill="currentColor">
            <path d="M17 1Q10 9 17 13Q24 9 17 1 M17 27Q24 19 17 15Q10 19 17 27 M3 14Q11 7 15 14Q11 21 3 14 M31 14Q23 21 19 14Q23 7 31 14"/>
            <circle cx="10" cy="7" r="1.8"/><circle cx="24" cy="7" r="1.8"/>
            <circle cx="10" cy="21" r="1.8"/><circle cx="24" cy="21" r="1.8"/>
          </svg>
        </div>
        <Cookbook />
      </main>
      <footer className="wrap flex flex-wrap justify-between gap-3">
        <span>Andaaz Se · AWS Winter Hacks</span>
        <span>{cloud ? 'AWS Sydney · Uploads require your confirmation' : 'Local preview · No videos are uploaded'}</span>
      </footer>
      {dialog === 'example' && <Walkthrough onClose={() => setDialog(null)} />}
      {dialog === 'video' && <VideoPreview cloud={cloud} onClose={() => setDialog(null)} />}
    </div>
  )
}
