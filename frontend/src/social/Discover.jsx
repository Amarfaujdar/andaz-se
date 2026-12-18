import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronRight, ChevronLeft, Search, Plus, BookOpen } from 'lucide-react'
import { motion, AnimatePresence } from 'motion/react'
import MapChoice from './MapChoice'
import Portrait from './Portrait'
import { Scene } from '../scenes/Scene'
import { useKitchen } from './state'
import { Head, Grid, Tabs, Connect, Avatar, Follow, Empty } from './ui'
import { season, picture } from './data'

export function Explore({ search = false }) {
  const { posts, people } = useKitchen()
  const [q, set] = useState('')
  const [region, pick] = useState('')
  const [tag, choose] = useState('All')
  const labels = ['All', 'Breakfast', 'Comfort food', 'Sweets', 'Celebrations', 'Community']
  const terms = q.toLowerCase().trim()
  const items = posts.filter(
    (p) =>
      (!region || p.region === region) &&
      (tag === 'All' || tag === p.category || (tag === 'Community' && !p.sample)) &&
      [p.title, p.region, p.memory, ...p.ingredients].join(' ').toLowerCase().includes(terms),
  )
  const trending = people.filter(
    (who) => who.name.toLowerCase().includes(terms) && items.some((p) => p.author === who.id),
  )
  const score = (who) =>
    posts
      .filter((p) => p.author === who.id)
      .reduce((s, p) => s + p.count + p.comments.length, who.followers || 0)
  return (
    <div className="page">
      <Head
        sprite="box"
        tag={search ? 'Find a family favourite' : 'A culinary atlas'}
        title={search ? 'Search' : 'Explore India'}
      >
        <div className="search">
          <Search />
          <input
            type="search"
            autoFocus={search}
            placeholder="Recipes, cooks or ingredients"
            value={q}
            onChange={(e) => set(e.target.value)}
          />
        </div>
      </Head>
      {!search && (
        <div className="atlas split">
          <div className="stack">
            <small className="kicker">Regional kitchens</small>
            <h2>{region || 'One country, countless tables.'}</h2>
            <p>
              {region
                ? items[0]?.memory || 'No matching stories yet. Share the first recipe from this region.'
                : 'Turn the map and pick a state, or choose a kitchen below.'}
            </p>
            {region && (
              <Link to={'/create?region=' + encodeURIComponent(region)} className="text-button">
                Contribute a regional recipe
              </Link>
            )}
            <Tabs
              items={['All regions', ...new Set(posts.map((p) => p.region).filter(Boolean))]}
              value={region || 'All regions'}
              change={(v) => pick(v === 'All regions' ? '' : v)}
            />
            <small>
              Illustrative map ·{' '}
              <a href="https://github.com/VictorCazanave/svg-maps/tree/master/packages/india">
                SVG Maps India
              </a>{' '}
              · CC BY 4.0 · extruded and recoloured
            </small>
          </div>
          <MapChoice pick={pick} region={region} />
        </div>
      )}
      <div className="section-title">
        <h2>Recipes</h2>
        <Tabs items={labels} value={tag} change={choose} />
      </div>
      <Grid items={items} empty="No recipes match this selection." />
      <h2 className="section-gap">{search ? 'Creators' : 'Trending creators'}</h2>
      <div className="people">
        {trending
          .sort((a, b) => score(b) - score(a))
          .slice(0, 9)
          .map((who) => (
            <div key={who.id} className="row between">
              <Link className="by" to={'/creator/' + who.id}>
                <Avatar who={who} />
                <span>
                  {who.name}
                  <small>{who.sample ? 'Sample creator' : who.followers + ' followers'}</small>
                </span>
              </Link>
              <Follow id={who.id} />
            </div>
          ))}
      </div>
      {!search && (
        <div className="challenge">
          <small className="kicker">Seasonal cooking challenge</small>
          <h2>{season}</h2>
          <p>Recreate a seasonal favourite and share the memory behind it.</p>
          <Link className="primary" to="/create?challenge=yes">
            Join the challenge <ArrowRight size={17} />
          </Link>
        </div>
      )}
      {!search && (
        <Grid
          items={posts.filter((p) => p.challenge === season)}
          empty="Be the first in your circle to join this season."
        />
      )}
    </div>
  )
}

export function Book() {
  const { posts, saved, me, local, remember } = useKitchen()
  const [filter, set] = useState('All recipes')
  const [query, search] = useState('')
  const [order, sort] = useState('Latest')
  const [idx, page] = useState(0)
  const [grid, toggle] = useState(true)
  const collections = local.collections || []
  const chosen = collections.find((c) => c.name === filter)
  const items = posts
    .filter((p) =>
      [p.title, p.region, ...p.ingredients].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
    )
    .filter((p) =>
      filter === 'All recipes'
        ? true
        : filter === 'Saved'
          ? saved.includes(p.id)
          : filter === 'My recipes'
            ? p.author === me
            : filter === 'Family'
              ? p.scope === 'family'
              : chosen?.ids.includes(p.id),
    )
  if (order === 'A–Z') items.sort((a, b) => a.title.localeCompare(b.title))
  const i = Math.min(idx, items.length - 1),
    p = items[i]
  function select(v) {
    page(0)
    set(v)
  }
  function create(e) {
    e.preventDefault()
    const name = new FormData(e.currentTarget).get('name').trim()
    if (
      name &&
      !['All recipes', 'Saved', 'Family', 'My recipes', ...collections.map((c) => c.name)].includes(name)
    ) {
      remember({ collections: [...collections, { name, ids: [] }] })
      select(name)
      e.currentTarget.reset()
    }
  }
  return (
    <div className="page shelf">
      <Head sprite="chai" tag="Private bookshelf" title="My cookbook"></Head>
      <div className="row wraprow">
        <input
          className="cloud-field"
          type="search"
          placeholder="Find a recipe or ingredient"
          aria-label="Search library"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <Tabs items={['Latest', 'A–Z']} value={order} change={sort} />
        <Link to="/family">My family</Link>
        <Link to="/recordings">Recordings</Link>
      </div>
      <details>
        <summary>Manage collections</summary>
        <form className="row" onSubmit={create}>
          <input
            className="cloud-field"
            required
            maxLength={28}
            placeholder="New collection"
            name="name"
          />
          <button className="icon" aria-label="Create collection">
            <Plus />
          </button>
        </form>
        <p className="subtle">Named collections stay on this device. Open book view to add recipes.</p>
      </details>
      <Tabs
        items={['All recipes', 'Saved', 'My recipes', 'Family', ...collections.map((c) => c.name)]}
        value={filter}
        change={select}
      />
      <button className="text-button" onClick={() => toggle(!grid)}>
        {grid ? 'Open book' : 'Grid view'}
      </button>
      {grid ? (
        <Grid items={items} />
      ) : p ? (
        <>
          <div className="spread">
            <AnimatePresence mode="wait">
              <motion.div
                key={p.id}
                className="paper-page"
                initial={{ rotateY: -87, opacity: 0.4 }}
                animate={{ rotateY: 0, opacity: 1 }}
                exit={{ rotateY: 85, opacity: 0.1 }}
                transition={{ duration: 0.47 }}
              >
                <img src={picture(p)} alt="Illustrative cover" />
                <div className="stack">
                  <small className="kicker">
                    {filter} · {i + 1} / {items.length}
                  </small>
                  <h2>{p.title}</h2>
                  <p className="annotation">{p.memory}</p>
                  <p className="subtle">{p.ingredients.slice(0, 6).join(' · ')}</p>
                  <Link className="text-button" to={'/recipe/' + p.id}>
                    Read recipe <ArrowRight size={17} />
                  </Link>
                  {collections.map((c) => (
                    <label className="check" key={c.name}>
                      <input
                        type="checkbox"
                        checked={c.ids.includes(p.id)}
                        onChange={(e) =>
                          remember({
                            collections: collections.map((v) =>
                              v === c
                                ? {
                                    ...c,
                                    ids: e.target.checked
                                      ? [...c.ids, p.id]
                                      : c.ids.filter((k) => k !== p.id),
                                  }
                                : v,
                            ),
                          })
                        }
                      />
                      {c.name}
                    </label>
                  ))}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="row center">
            <button
              disabled={!i}
              onClick={() => page(i - 1)}
              className="icon"
              aria-label="Previous page"
            >
              <ChevronLeft />
            </button>
            <BookOpen />
            <button
              className="icon"
              disabled={i === items.length - 1}
              onClick={() => page(i + 1)}
              aria-label="Next page"
            >
              <ChevronRight />
            </button>
          </div>
        </>
      ) : (
        <Empty
          title={
            chosen ? 'Add recipes from your Saved shelf.' : 'Your shelf is waiting for its first recipe.'
          }
        >
          {chosen ? (
            <button onClick={() => select('Saved')} className="text-button">
              Open Saved
            </button>
          ) : (
            <Link className="primary" to="/explore">
              Discover recipes
            </Link>
          )}
        </Empty>
      )}
    </div>
  )
}

export function Family() {
  const { signed, relatives, send, posts, people, me } = useKitchen()
  const [selected, set] = useState()
  return (
    <div className="page">
      <Head sprite="hello" tag="Private family circle" title="Our kitchen tree">
        <Link className="primary" to="/create">
          Add a recipe
        </Link>
      </Head>
      {!signed ? (
        <Connect />
      ) : (
        <>
          <div className="atlas split">
            <div className="stack">
              <h2>Who taught you?</h2>
              <p>
                Add the people behind your dishes to your private tree. These entries do not grant
                account access.
              </p>
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault()
                  const f = e.currentTarget
                  send('/profile', Object.fromEntries(new FormData(f)), () => f.reset())
                }}
              >
                <Portrait key={relatives.length} />
                <input
                  name="relative"
                  className="cloud-field"
                  placeholder="Name"
                  required
                  maxLength={45}
                />
                <input
                  name="relation"
                  className="cloud-field"
                  placeholder="Relationship"
                  required
                  maxLength={40}
                />
                <select name="parent" aria-label="Learned from" className="cloud-field">
                  <option value="">Learned from…</option>
                  {relatives.map((r) => (
                    <option key={r._id} value={r._id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <textarea
                  className="cloud-field"
                  name="memory"
                  placeholder="A cooking memory"
                  maxLength={500}
                />
                <button className="primary" disabled={relatives.length >= 40}>
                  Add to tree
                </button>
              </form>
            </div>
            <div>
              <div className="scene">
                <Scene type="tree" nodes={relatives.slice(-10)} pick={set} />
              </div>
              {selected && (
                <p>
                  {selected.photo && <img className="face" src={selected.photo} alt="" />}
                  {selected.name} · {selected.memory}
                </p>
              )}
            </div>
          </div>
          {relatives.map((r) => (
            <div className="row between list-item" key={r._id}>
              <button onClick={() => set(r)}>
                {r.name} · {r.relation} · {r.memory}
              </button>
              <button
                className="text-button"
                onClick={() => send('/profile', { remove: r._id }, () => set(null))}
              >
                Remove
              </button>
            </div>
          ))}
          <h2 className="section-gap">Circle members</h2>
          <div className="people">
            {people
              .filter((w) => w.family)
              .map((w) => (
                <Link key={w.id} className="by" to={'/creator/' + w.id}>
                  <Avatar who={w} />
                  {w.name}
                  {me === w.id ? ' (you)' : ''}
                </Link>
              ))}
          </div>
          <p className="subtle">
            Membership is managed through your family’s Cognito group. Development mode uses a single
            shared kitchen.
          </p>
          <h2 className="section-gap">Private recipes</h2>
          <Grid items={posts.filter((p) => p.scope === 'family')} />
        </>
      )}
    </div>
  )
}
