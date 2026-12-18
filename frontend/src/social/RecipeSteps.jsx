import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { getRecipeById, syncEcho } from '../services/recipes'
import { resolveStepVisuals } from '../utils/resolveSprites'
import { useKitchen } from './state'
import Sprite from './Sprite'
import { shortTime } from './data'

export default function RecipeSteps({ id, post }) {
  const { token, signed, health } = useKitchen()
  const [recipe,setRecipe] = useState(null)
  const [number,setNumber] = useState(1)
  const [session,link] = useState(null)
  const [message,notify] = useState('')
  const [busy,setBusy] = useState(false)
  const pending = useRef(false)
  const canSync = signed && health.result?.recipeSync
  useEffect(() => {
    const c = new AbortController()
    setRecipe(null)
    link(null)
    setNumber(1)
    notify('')
    getRecipeById(id,token,c.signal).then(data=>{
      if (!c.signal.aborted) setRecipe(data)
    }).catch(err=>{ if (!c.signal.aborted) notify(err.message) })
    return () => c.abort()
  },[id,token,signed])

  function apply(state) {
    link(state.version ? state : null)
    if (state.currentStep) setNumber(state.currentStep)
  }
  useEffect(() => {
    if (!canSync || !recipe) return
    const c = new AbortController()
    let timer
    async function read() {
      try {
        if (document.hidden || pending.current) return
        const state = await syncEcho(id,token,{action:'read'},c.signal)
        if (!c.signal.aborted && !pending.current) {
          apply(state)
          notify('')
        }
      } catch {
        if (!c.signal.aborted && session) notify('Reconnecting to Echo…')
      } finally {
        if (session && !c.signal.aborted) timer = setTimeout(read,2000)
      }
    }
    if (!busy) {
      if (session) timer = setTimeout(read,2000)
      else read()
    }
    return () => { c.abort(); clearTimeout(timer) }
  },[canSync,recipe,id,token,session?.version,busy])

  async function update(action,currentStep=number) {
    if (pending.current) return
    if (!canSync) {
      notify(signed?'Echo sync is not configured.':'Sign in and link your Alexa account first.')
      return
    }
    pending.current=true
    setBusy(true)
    try {
      apply(await syncEcho(id,token,{action,currentStep,version:session?.version}))
      notify('')
    } catch (err) { notify(err.message) }
    finally { pending.current=false; setBusy(false) }
  }
  if (!recipe) return <div className="page" role="status">{message || 'Opening recipe…'} <Link to="/">Home</Link></div>
  const step = recipe.steps[number-1]
  const {dadi,flame,ingredients,ware} = resolveStepVisuals(step)
  function move(delta) {
    const next = number+delta
    if (busy || next<1 || next>recipe.steps.length) return
    if (session) update('move',next)
    else setNumber(next)
  }
  return <section className="page step-view" aria-label={recipe.title}
    onKeyDown={e=>{ if (e.key==='ArrowRight') move(1); if (e.key==='ArrowLeft') move(-1) }}>
    <h1>{recipe.title}</h1>
    <div className="step-bar">
      <button className="icon" aria-label="Previous step" disabled={busy||number===1} onClick={()=>move(-1)}><ChevronLeft/></button>
      <span aria-live="polite">Step {number} of {recipe.steps.length}{recipe.totalDurationSec>0 && ' · '+shortTime(step.startTimeSec)}</span>
      <button className="icon" aria-label="Next step" disabled={busy||number===recipe.steps.length} onClick={()=>move(1)}><ChevronRight/></button>
    </div>
    <motion.article key={number} className="step-paper" drag="x" dragConstraints={{left:0,right:0}}
      dragElastic={0.2} initial={{opacity:0.6}} animate={{opacity:1}}
      onDragEnd={(_,info)=>{if(Math.abs(info.offset.x)>45) move(info.offset.x<0?1:-1)}}>
      <Sprite name={'dadi/'+(dadi.loop || dadi.pose)} className="step-dadi"/>
      <h2>{step.title}</h2>
      {step.dadiTip!==step.title && <p>{step.dadiTip}</p>}
      <div className="step-tags">
        {step.heat!=='off' && <span className="cue">{flame && <Sprite name={'ui/'+flame}/>}{step.heat} heat</span>}
        {ingredients.map(({label,cue,spiceSprite,gestureSprite},i)=><span key={i} className="cue">
          {gestureSprite && <Sprite name={'dadi/'+gestureSprite}/>}{cue}
          {spiceSprite && <Sprite name={'spices/'+spiceSprite}/>}{label}</span>)}
        {ware.map(k=><span key={k} className="cue"><Sprite name={'kitchenware/'+k}/>{k}</span>)}
      </div>
    </motion.article>
    <div className="step-tags">
      <Link className="secondary" to={'/details/'+(post?.id || (id==='gajar-halwa-001'?'sample-3':id))}>Read All</Link>
      <button className="primary" disabled={busy} onClick={()=>update(session?'stop':'start')}>
        <Sprite name="ui/alexa-dot"/>{session?'Disconnect Echo':'Send to Echo'}</button>
    </div>
    <p role="status">{message || (session && 'Synced. Open the Andaaz Se skill on your Echo.')}</p>
  </section>
}
