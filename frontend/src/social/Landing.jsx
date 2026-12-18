import {useRef,useState,useLayoutEffect} from 'react'
import {Link} from 'react-router-dom'
import {motion,useReducedMotion} from 'motion/react'
import {Sparkles,ArrowRight,Plus,ChevronLeft,ChevronRight,Play,ArrowUpRight} from 'lucide-react'
import {gsap} from 'gsap'
import {ScrollTrigger} from 'gsap/ScrollTrigger'
import {useKitchen} from './state'
import {samples,faces,picture,covers} from './data'
import {Actions,By,Follow,Tabs,Empty} from './ui'
import Dialog from '../components/Dialog'
import {Scene} from '../scenes/Scene'
gsap.registerPlugin(ScrollTrigger)

function Bloom(){
  return <svg width="25" height="25" viewBox="-15 -15 30 30" fill="none" stroke="currentColor" aria-hidden="true">
    {Array.from({length:8},(_,i)=><path key={i} transform={'rotate('+i*45+')'} d="M0-3 Q-5-9 0-14 Q5-9 0-3Z"/>)}
    <circle r="2"/></svg>
}
const slides=[['/hero.webp',0], [covers[4],4],[covers[3],3]]
function Hero(){
  const [index,set]=useState(0)
  const [box,open]=useState(false)
  const [src,id]=slides[index],p=samples[id]
  const el=useRef(), reduce=useReducedMotion()
  useLayoutEffect(()=>{
    if(reduce)return
    const context=gsap.context(()=>{
      gsap.to('.film',{yPercent:14,scale:1.08,ease:'none',scrollTrigger:{trigger:el.current,start:'top top',end:'bottom top',scrub:true}})
      gsap.to('.headline',{yPercent:-14,opacity:.12,scrollTrigger:{trigger:el.current,start:'20% top',end:'90% top',scrub:true}})
    },el)
    return ()=>context.revert()
  },[reduce])
  return <section ref={el} className="cinema" aria-label="Kitchen stories">
    <div className="film"><motion.img key={src} initial={{opacity:.45}} animate={{opacity:1}} transition={{duration:.65}} src={src} alt="" fetchPriority="high"/></div>
    <div className="shade"/>
    {index===0&&<div className="atmosphere"><Scene type="kitchen"/><div className="steam"><i/><i/><i/></div></div>}
    <div className="hero-inside wide">
      <div className="headline">
        <button className="ornament" onClick={()=>open(true)} title="Enter the 3D kitchen" aria-label="Enter the interactive kitchen"><Bloom/><span/> A taste of home</button>
        <h1>Every recipe<br/>has a <em>story.</em></h1>
        <p>Preserve family recipes, discover regional flavours<br className="desktop"/> and cook with the wisdom of generations.</p>
        <div className="cta"><Link to="/explore" className="primary">Explore recipes <ArrowRight size={19}/></Link>
        <Link to="/studio" className="studio-btn"><Sparkles size={18}/>AI Recipe Studio</Link></div>
      </div>
      <div className="hero-bottom">
        <div className="slide-nav">
          <button onClick={()=>set((index+2)%3)} aria-label="Previous feature"><ChevronLeft/></button>
          <button onClick={()=>set((index+1)%3)} aria-label="Next feature"><ChevronRight/></button>
          <div>{slides.map((s,i)=><button key={i} aria-current={index===i} onClick={()=>set(i)} aria-label={'Show '+samples[s[1]].title}/>)}</div>
        </div>
        <Link to={'/story/'+p.id} className="featured"><span className="play"><Play fill="currentColor" size={17}/></span><span><small>Featured sample story</small><strong>{p.title}</strong></span><ArrowUpRight size={19}/></Link>
      </div>
    </div>
    {box&&<Spices close={()=>open(false)}/>}
  </section>
}
function Spices({close}){
  const [view,change]=useState('Kitchen')
  const [detail,focus]=useState(0)
  const [i,set]=useState(0)
  const spices=['Haldi','Chilli','Cumin','Coriander','Mustard','Fenugreek','Cardamom']
  return <Dialog title="Inside the kitchen" subtitle="Drag to rotate" onClose={close}>
    <Tabs items={['Kitchen','Spice box']} value={view} change={change}/>
    {view==='Kitchen'?<>
      <div className="scene"><Scene type="room" pick={focus}/></div>
      <Tabs items={['Pot','Turmeric','Chilli','Herbs']} value={['Pot','Turmeric','Chilli','Herbs'][detail]} change={v=>focus(['Pot','Turmeric','Chilli','Herbs'].indexOf(v))}/>
      <p>{['Simmer the dal in a heavy pot until it breaks down easily.','A pinch of turmeric turns the water golden.','Toast chillies briefly in ghee for a smoky finish.','Add fresh coriander just before serving.'][detail]}</p>
      <Link className="text-button" to="/recipe/sample-0">Explore the dal recipe</Link>
    </>:<>
    <div className="scene"><Scene type="spices" pick={set} selected={i}/></div>
    <Tabs items={spices} value={spices[i]} change={v=>set(spices.indexOf(v))}/>
    <p>{['Golden turmeric colours the dal.','Dried chillies infuse hot ghee.','Cumin crackles at the start of a tadka.','Toast coriander seeds before grinding.','Mustard seeds pop in hot oil.','Rub dried methi leaves between your palms.','Crush cardamom just before adding it to halwa.'][i]}</p>
    </>}
  </Dialog>
}
function Stories(){
  const rail=useRef()
  const {posts,person}=useKitchen()
  const items=[...posts.filter(p=>!p.sample&&p.memory), ...[0,2,5,3,1,4].map(i=>samples[i])]
  return <section className="stories wide"><div className="section-title"><h2>Kitchen stories</h2><Bloom/>
    <Link to="/reels">View all <ArrowRight size={17}/></Link></div>
    <div className="story-wrap" aria-label="Family and sample stories"><div className="story-rail" ref={rail}>
      <Link to="/create" className="story-dot yours"><span><img src={covers[6]} alt=""/><b><Plus size={17}/></b></span>Your story</Link>
      {items.map(p=><Link className="story-dot" key={p.id} to={'/story/'+p.id}><span><img src={person(p.author).avatar||picture(p)} alt=""/></span>{person(p.author).name.split(' ')[0]}</Link>)}
      {[0,1,2,3,4,5].map(i=><Link className="story-dot" key={i} to={'/recipe/sample-'+i}><span><img src={covers[i]} alt=""/></span>{['Tadka','Biryani','Dosa','Halwa','Parathas','Paneer'][i]}</Link>)}
    </div><button className="rail-next" aria-label="More stories" onClick={()=>{const r=rail.current;r.scrollBy({left:r.scrollLeft+r.clientWidth>=r.scrollWidth-5?-r.scrollWidth:r.clientWidth*.65,behavior:'smooth'})}}><ChevronRight/></button></div>
  </section>
}
export function Feed(){
  const [tab,change]=useState('For you')
  const {posts,following,saved}=useKitchen()
  const regions=posts.filter(p=>saved.includes(p.id)||p.liked).map(p=>p.region)
  const score=p=>4*following.includes(p.author)+2*regions.includes(p.region)+Number(!p.sample)
  const list=tab==='Following'?posts.filter(p=>following.includes(p.author)):tab==='Latest'?posts:[...posts].sort((a,b)=>score(b)-score(a))
  return <section className="wide feed" id="feed"><div className="section-title"><h2>From the community</h2><Tabs items={['For you','Following','Latest']} value={tab} change={change}/></div>
    {!list.length?<Empty title="Follow a creator to see their recipes here."/>:<div className="feed-grid">{list.map(p=><article key={p.id}>
      <div className="row between"><By post={p}/><Follow id={p.author}/></div>
      <Link to={'/recipe/'+p.id} className="feed-image"><motion.img layoutId={'picture'+p.id} whileHover={{scale:1.05}} transition={{duration:.55}} src={picture(p)} alt={p.sample?p.title:'Illustrative recipe cover'} loading="lazy"/></Link>
      <Actions post={p}/><Link to={'/recipe/'+p.id}><h3>{p.title}</h3></Link><p>{p.memory}</p>{!p.sample&&<small>Illustrative cover</small>}
    </article>)}</div>}
  </section>
}
export default function Landing(){
  const [open,toggle]=useState(false)
  return <><Hero/><Stories/><Feed/><div className="wide dabba"><Bloom/><h2>Seven spices, a thousand memories.</h2><button className="text-button" onClick={()=>toggle(true)}>Enter the 3D kitchen <ArrowUpRight size={17}/></button></div>
    {open&&<Spices close={()=>toggle(false)}/>}</>
}
