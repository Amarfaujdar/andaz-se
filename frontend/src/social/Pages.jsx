import { lazy } from 'react'
import { useLocation, Link } from 'react-router-dom'
import { useKitchen } from './state'
import { WorldPage, Recordings } from './WorldPage'
import { Explore, Book, Family } from './Discover'
import { Settings, Profile, Inbox } from './Account'
import { Studio, Create } from './Studio'
import RecipeSteps from './RecipeSteps'
import { Detail, Cook, Reels } from './Recipes'
import { Empty } from './ui'
import './pages.css'

const Visual = lazy(() => import('./Visual'))
export default function Pages() {
  const {pathname,hash} = useLocation()
  const [, path, id] = pathname.split('/')
  const { posts, people, signed } = useKitchen()
  const p = posts.find((p) => p.id === id)
  if (path === 'recipe' && p && (!p.steps.length || hash === '#comments')) return <Detail post={p} />
  if (path === 'recipe' && id) return <RecipeSteps key={id} id={id} post={p} />
  if (path === 'details' && p) return <Detail post={p} />
  if (path === 'visual' && p?.steps?.length) return <Visual key={id} post={p} />
  if (path === 'cook' && p) return <Cook post={p} />
  if (path === 'story' && p) return <Reels story id={id} />
  if (path === 'creator' && people.some((w) => w.id === id)) return <Profile id={id} />
  const pages = {
    kitchen: <WorldPage />,
    recordings: <Recordings />,
    explore: <Explore />,
    search: <Explore search />,
    book: <Book />,
    family: <Family />,
    reels: <Reels />,
    studio: <Studio />,
    create: <Create />,
    settings: <Settings />,
    notifications: <Inbox alerts />,
    messages: <Inbox />,
  }
  return Object.hasOwn(pages, path) ? (
    pages[path]
  ) : (
    <div className="page">
      <Empty title="This page isn’t available.">
        <Link className="primary" to={signed ? '/' : '/settings'}>
          {signed ? 'Back home' : 'Connect your account'}
        </Link>
      </Empty>
    </div>
  )
}
