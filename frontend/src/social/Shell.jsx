import Sprite from './Sprite'
import { useState, useEffect, lazy, Suspense } from 'react'
import { Link, NavLink, Routes, Route, useLocation } from 'react-router-dom'
import {
  House,
  Compass,
  Clapperboard,
  Users,
  Search,
  Bell,
  Send,
  ChevronDown,
  Sun,
  Moon,
  Plus,
  Settings,
  UserRound,
  Sparkles,
} from 'lucide-react'
import { motion, MotionConfig } from 'motion/react'
import { useKitchen, KitchenProvider } from './state'
import Opening from './Opening'

import Landing from './Landing'
import { Avatar } from './ui'
import LocalStatus from '../components/LocalStatus'
import Walkthrough from '../components/Walkthrough'

const Pages = lazy(() => import('./Pages'))
const nav = [
  ['/', 'Home', House],
  ['/studio', 'Family Upload', Plus],
]
function Logo() {
  return (
    <Link to="/" className="wordmark" aria-label="Andaaz Se home">
      <Sprite name="pot" />
      Andaaz<i>Se</i>
    </Link>
  )
}
function Bar() {
  const { dark, setDark, me, person } = useKitchen()
  const [open, toggle] = useState(false)
  const location = useLocation()
  useEffect(() => {
    function close(e) {
      if (e.key === 'Escape') toggle(false)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [])
  useEffect(() => {
    toggle(false)
    window.scrollTo({ top: 0, behavior: 'instant' })
    document.title = 'Andaaz Se | ' + (location.pathname.split('/')[1] || 'Family recipes')
  }, [location.pathname])
  return (
    <div className="mast">
      <div className="mast-inner">
        <Logo />
        <div className="mainnav" role="navigation" aria-label="Main">
          {nav.map(([path, label, Icon]) => (
            <NavLink end key={path} to={path}>
              {location.pathname===path && <motion.span className="tab-slide" layoutId="dock" transition={{type:'spring',stiffness:420,damping:34}}/>}
              <Icon />
              {label}
            </NavLink>
          ))}
        </div>
        <div className="tools">
          <Link to="/search" aria-label="Search">
            <Search />
          </Link>
          <Link to="/notifications" aria-label="Notifications">
            <Sprite name="bell" />
          </Link>
          <Link to="/messages" aria-label="Messages">
            <Send />
          </Link>
          <button
            className="account"
            aria-label="Account menu"
            aria-expanded={open}
            onClick={() => toggle(!open)}
          >
            {me ? <Avatar who={person(me)} /> : <UserRound />}
            <ChevronDown size={15} />
          </button>
        </div>
        {open && (
          <>
            <button className="scrim" aria-label="Close menu" onClick={() => toggle(false)} />
            <div className="popover" onKeyDown={(e) => e.key === 'Escape' && toggle(false)}>
              <Link to={me ? '/creator/' + me : '/settings'}>
                <UserRound />
                {me ? 'My profile' : 'Connect account'}
              </Link>
              <Link to="/explore">
                <Compass />
                Explore
              </Link>
              <Link to="/reels">
                <Clapperboard />
                Reels
              </Link>
              <Link to="/family">
                <Users />
                My family
              </Link>
              <Link to="/kitchen">
                <House />
                3D kitchen
              </Link>
              <Link to="/studio">
                <Sparkles />
                AI Recipe Studio
              </Link>
              <Link to="/create">
                <Plus />
                New recipe
              </Link>
              <Link to="/settings">
                <Settings />
                Settings & privacy
              </Link>
              <button onClick={() => setDark(!dark)}>
                {dark ? <Sun /> : <Moon />}
                {dark ? 'Light' : 'Dark'} theme
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
function Screen() {
  const loc = useLocation(),
    { health } = useKitchen()
  const [help, show] = useState(false)
  return (
    <>
      <Opening />
      {!loc.pathname.startsWith('/visual/') && <Bar />}
      <motion.main
        key={loc.pathname}
        initial={{ opacity: 0.5, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.26 }}
      >
        <Suspense
          fallback={
            <div className="page" role="status">
              Opening the kitchen…
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="*" element={<Pages />} />
          </Routes>
        </Suspense>
      </motion.main>
      {!loc.pathname.startsWith('/visual/') &&
        !loc.pathname.startsWith('/recipe/') &&
        loc.pathname !== '/reels' &&
        !loc.pathname.startsWith('/story/') && (
          <div className="endline wide">
            <Logo />
            <button onClick={() => window.dispatchEvent(new Event('play-opening'))}>
              Replay opening
            </button>
            <Link to="/kitchen">3D kitchen</Link>
            <button onClick={() => show(true)}>How it works</button>
            <Link to="/studio">AI Recipe Studio</Link>
            <Link to="/settings">Privacy</Link>
            {import.meta.env.DEV && (
              <details>
                <summary>Service status</summary>
                <LocalStatus {...health} />
              </details>
            )}
          </div>
        )}
      {help && <Walkthrough onClose={() => show(false)} />}
    </>
  )
}
export default function Shell() {
  return (
    <MotionConfig reducedMotion="user">
      <KitchenProvider>
        <Screen />
      </KitchenProvider>
    </MotionConfig>
  )
}
