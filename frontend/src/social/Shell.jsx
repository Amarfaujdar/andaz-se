import { useState, useEffect, lazy, Suspense } from 'react'
import { Link,NavLink,Routes,Route,useLocation } from 'react-router-dom'
import { House,Compass,Clapperboard,BookOpen,Users,Search,Bell,Send,ChevronDown,Sun,Moon,Plus,Settings,UserRound,Sparkles } from 'lucide-react'
import { motion,MotionConfig } from 'motion/react'
import { useKitchen,KitchenProvider } from './state'
import Landing from './Landing'
import { Avatar } from './ui'
import LocalStatus from '../components/LocalStatus'
import Walkthrough from '../components/Walkthrough'
import { faces } from './data'

const Pages=lazy(()=>import('./Pages'))
const nav=[['/','Home',House],['/explore','Explore',Compass],['/reels','Reels',Clapperboard],['/book','Cookbook',BookOpen],['/family','Family',Users]]
function Logo(){
  return <Link to="/" className="wordmark" aria-label="Andaaz Se home">
    <svg width="48" height="51" viewBox="0 0 52 55" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 26Q25 31 46 26Q45 46 26 47Q8 46 6 26ZM11 48Q26 51 41 48M6 26Q24 21 46 26M7 32Q0 27 2 24Q4 22 8 26M45 32Q53 27 50 24Q48 22 44 26M10 34Q26 40 42 34"/>
      <path d="M25 21C13 13 37 12 27 3C42 13 23 13 25 21M16 21C9 15 19 13 15 9M34 21C30 17 42 17 39 10"/>
      <path d="M19 40L21 42M26 41V43M33 40L31 42"/>
    </svg>Andaaz<i>Se</i>
  </Link>
}
function Bar(){
  const {dark,setDark,me,person}=useKitchen()
  const [open,toggle]=useState(false)
  const location=useLocation()
  useEffect(()=>{
    function close(e){if(e.key==='Escape')toggle(false)}
    window.addEventListener('keydown',close)
    return ()=>window.removeEventListener('keydown',close)
  },[])
  useEffect(()=>{
    toggle(false)
    window.scrollTo({top:0,behavior:'instant'})
    document.title='Andaaz Se | '+(location.pathname.split('/')[1]||'Family recipes')
  },[location.pathname])
  return <div className="mast"><div className="mast-inner"><Logo/>
    <div className="mainnav" role="navigation" aria-label="Main">{nav.map(([path,label,Icon])=><NavLink end key={path} to={path}><Icon/>{label}</NavLink>)}</div>
    <div className="tools">
      <Link to="/search" aria-label="Search"><Search/></Link>
      <Link to="/notifications" aria-label="Notifications"><Bell/></Link>
      <Link to="/messages" aria-label="Messages"><Send/></Link>
      <button className="account" aria-label="Account menu" aria-expanded={open} onClick={()=>toggle(!open)}>
        {me?<Avatar who={person(me)}/>:<img alt="Sample profile" src={faces[4]}/>}<ChevronDown size={15}/>
      </button>
    </div>
    {open&&<><button className="scrim" aria-label="Close menu" onClick={()=>toggle(false)}/><div className="popover" onKeyDown={e=>e.key==='Escape'&&toggle(false)}>
      <Link to={me?'/creator/'+me:'/settings'}><UserRound/>{me?'My profile':'Connect account'}</Link>
      <Link to="/studio"><Sparkles/>AI Recipe Studio</Link><Link to="/create"><Plus/>New recipe</Link>
      <Link to="/settings"><Settings/>Settings & privacy</Link>
      <button onClick={()=>setDark(!dark)}>{dark?<Sun/>:<Moon/>}{dark?'Light':'Dark'} theme</button>
    </div></>}
  </div></div>
}
function Screen(){
  const loc=useLocation(),{health}=useKitchen()
  const [help,show]=useState(false)
  return <><Bar/><motion.main key={loc.pathname} initial={{opacity:0.5,y:5}} animate={{opacity:1,y:0}} transition={{duration:.26}}>
    <Suspense fallback={<div className="page" role="status">Opening the kitchen…</div>}>
      <Routes><Route path="/" element={<Landing/>}/><Route path="*" element={<Pages/>}/></Routes>
    </Suspense></motion.main>
    {loc.pathname!=='/reels'&&!loc.pathname.startsWith('/story/')&&<div className="endline wide"><Logo/><button onClick={()=>show(true)}>How it works</button><Link to="/studio">AI Recipe Studio</Link>
    <Link to="/settings">Privacy</Link><LocalStatus {...health}/></div>}
    {help&&<Walkthrough onClose={()=>show(false)}/>}</>
}
export default function Shell(){return <MotionConfig reducedMotion="user"><KitchenProvider><Screen/></KitchenProvider></MotionConfig>}

