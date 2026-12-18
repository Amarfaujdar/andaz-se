import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import DishArt, { dishes } from './DishArt'
import { Search, ArrowRight, Plus, ChevronLeft, ChevronRight, ArrowUpRight } from 'lucide-react'
import Sprite from './Sprite'

import { useKitchen } from './state'
import { samples } from './data'
import { Save, Avatar, Tabs, Empty } from './ui'
import Dialog from '../components/Dialog'
import { Scene } from '../scenes/Scene'

function Bloom() {
  return (
    <svg
      width="25"
      height="25"
      viewBox="-15 -15 30 30"
      fill="none"
      stroke="currentColor"
      aria-hidden="true"
    >
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} transform={'rotate(' + i * 45 + ')'} d="M0-3 Q-5-9 0-14 Q5-9 0-3Z" />
      ))}
      <circle r="2" />
    </svg>
  )
}
function Welcome({ family, choose, items }) {
  const { me, person, saved } = useKitchen()
  const [savedOnly, filterSaved] = useState(false)
  const [hour, setHour] = useState(() => new Date().getHours())
  useEffect(() => {
    const timer = setInterval(() => setHour(new Date().getHours()), 60000)
    return () => clearInterval(timer)
  }, [])
  const [category, select] = useState('')
  const filtered = items.filter(p => !savedOnly || saved.includes(p.id)).filter(
    (p) =>
      !category ||
      p.title.toLowerCase().includes(category.toLowerCase()) ||
      p.category === category ||
      (category === 'Snacks' && /samosa|chaat|pakora/i.test(p.title)),
  )
  const rail = useRef(null)
  return (
    <section className="welcome">
      <div className="greet">
        <Sprite name="hello" />
        <div>
          <h1>Namaste{me ? ', ' + person(me).name.split(' ')[0] : ''}!</h1>
          <p>Aaj rasoi mein kya ban raha hai?</p>
        </div>
      </div>
      <Link className="find-dish" to="/search">
        <Search size={19} />
        Kya pakana hai?
        <ArrowRight size={18} />
      </Link>
      <div className="rasoi-banner">
        <span>{hour < 5 ? 'Late-night bites' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'}</span>
      </div>
      <div className="categories">
        {dishes.map(([label, asset]) => (
          <button
            key={label}
            aria-pressed={category === label}
            onClick={() => select(category === label ? '' : label)}
          >
            <span>
              <Sprite name={'dishes/' + asset} />
            </span>
            {label}
          </button>
        ))}
      </div>
      <div className="choice">
        <Tabs
          items={['Community Dadis', 'Family Only']}
          value={family ? 'Family Only' : 'Community Dadis'}
          change={(v) => choose(v === 'Family Only')}
        />
        <button className="cue saved-chip" aria-pressed={savedOnly} onClick={()=>filterSaved(!savedOnly)}>
          <Sprite name="heart"/> Saved ({saved.length})
        </button>
      </div>
      <div className="row between">
        <h2>{family ? 'Our family recipes' : 'Recipe deck'}</h2>
        <div className="row">
          {[-1, 1].map((n) => (
            <button
              className="icon"
              key={n}
              aria-label={n > 0 ? 'More recipes' : 'Previous recipes'}
              onClick={() =>
                rail.current.scrollBy({
                  left: n * (rail.current.firstElementChild?.offsetWidth + 18 || 0),
                })
              }
            >
              {n > 0 ? <ChevronRight /> : <ChevronLeft />}
            </button>
          ))}
        </div>
      </div>
      <div className="recipe-deck" ref={rail} key={category + family + savedOnly}>
        {filtered.map((p) => (
          <article key={p.id}>
            <Link to={(p.steps.length ? '/recipe/' : '/details/') + p.id}>
              <small>
                {p.sample ? 'Sample · ' : ''}
                {p.region || p.category || 'Family kitchen'}
              </small>
              <h2>{p.title}</h2>
              <p>{[p.time, p.steps.length + ' steps'].filter(Boolean).join(' · ')}</p>
              <strong>{person(p.author).name}</strong>
              <ArrowUpRight size={19} />
              <DishArt post={p} />
            </Link>
            <Save post={p} />
          </article>
        ))}
      </div>
      {family && filtered.length > 0 && (
        <Link to="/family" className="text-button">
          Manage family
        </Link>
      )}
      {!filtered.length && (
        <Empty title={family ? 'No matching family recipes' : 'No matching recipes'}>
          <Link className="text-button" to={family ? '/family' : '/create'}>
            {family ? 'Manage family' : 'Add a recipe'}
          </Link>
        </Empty>
      )}
    </section>
  )
}

function Spices({ close }) {
  const [view, change] = useState('Kitchen')
  const [detail, focus] = useState(0)
  const [i, set] = useState(0)
  const spices = ['Haldi', 'Chilli', 'Cumin', 'Coriander', 'Mustard', 'Fenugreek', 'Cardamom']
  return (
    <Dialog title="Inside the kitchen" subtitle="Drag to rotate" onClose={close}>
      <Tabs items={['Kitchen', 'Spice box']} value={view} change={change} />
      {view === 'Kitchen' ? (
        <>
          <div className="scene">
            <Scene type="room" pick={focus} />
          </div>
          <Tabs
            items={['Pot', 'Turmeric', 'Chilli', 'Herbs']}
            value={['Pot', 'Turmeric', 'Chilli', 'Herbs'][detail]}
            change={(v) => focus(['Pot', 'Turmeric', 'Chilli', 'Herbs'].indexOf(v))}
          />
          <p>
            {
              [
                'Simmer the dal in a heavy pot until it breaks down easily.',
                'A pinch of turmeric turns the water golden.',
                'Toast chillies briefly in ghee for a smoky finish.',
                'Add fresh coriander just before serving.',
              ][detail]
            }
          </p>
          <Link className="text-button" to="/recipe/sample-0">
            Explore the dal recipe
          </Link>
        </>
      ) : (
        <>
          <div className="scene">
            <Scene type="spices" pick={set} selected={i} />
          </div>
          <Tabs items={spices} value={spices[i]} change={(v) => set(spices.indexOf(v))} />
          <p>
            {
              [
                'Golden turmeric colours the dal.',
                'Dried chillies infuse hot ghee.',
                'Cumin crackles at the start of a tadka.',
                'Toast coriander seeds before grinding.',
                'Mustard seeds pop in hot oil.',
                'Rub dried methi leaves between your palms.',
                'Crush cardamom just before adding it to halwa.',
              ][i]
            }
          </p>
        </>
      )}
    </Dialog>
  )
}
function Stories() {
  const rail = useRef()
  const { posts, person, me } = useKitchen()
  const candidates = [
    ...posts.filter((p) => !p.sample && p.memory),
    ...[0, 2, 5, 3, 1, 4].map((i) => samples[i]),
  ]
  const items = candidates.filter(
    (post, index) => candidates.findIndex((other) => other.author === post.author) === index,
  )
  return (
    <section className="stories wide">
      <div className="section-title">
        <h2>Kitchen stories</h2>
        <Bloom />
        <Link to="/reels">
          View all <ArrowRight size={17} />
        </Link>
      </div>
      <div className="story-wrap" aria-label="Family and sample stories">
        <div className="story-rail" ref={rail}>
          <Link to="/create" className="story-dot yours">
            <span>
              {me && <Avatar who={person(me)} />}
              <b>
                <Plus size={17} />
              </b>
            </span>
            Your story
          </Link>
          {items.map((p) => (
            <Link className="story-dot" key={p.id} to={'/story/' + p.id}>
              <span>
                <Avatar who={person(p.author)} />
              </span>
              {person(p.author).name.split(' ')[0]}
            </Link>
          ))}
        </div>
        <button
          className="rail-next"
          aria-label="More stories"
          onClick={() => {
            const r = rail.current
            r.scrollBy({
              left:
                r.scrollLeft + r.clientWidth >= r.scrollWidth - 5
                  ? -r.scrollWidth
                  : r.clientWidth * 0.65,
              behavior: 'smooth',
            })
          }}
        >
          <ChevronRight />
        </button>
      </div>
    </section>
  )
}
export default function Landing() {
  const [open, toggle] = useState(false)
  const [family, choose] = useState(false)
  const { posts } = useKitchen()
  const items = posts.filter((p) => (family ? p.scope === 'family' : p.sample || p.scope === 'public'))
  const deck = [...items].sort(
    (a, b) =>
      Number(a.sample) - Number(b.sample) ||
      Number(/winter/i.test(b.memory)) - Number(/winter/i.test(a.memory)),
  )
  return (
    <>
      <Welcome family={family} choose={choose} items={deck} />
      {!family && <Stories />}
      <div className="wide dabba">
        <Bloom />
        <h2>Seven spices, a thousand memories.</h2>
        <button className="text-button" onClick={() => toggle(true)}>
          Explore the spice box <ArrowUpRight size={17} />
        </button>
      </div>
      {open && <Spices close={() => toggle(false)} />}
    </>
  )
}
