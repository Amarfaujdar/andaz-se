import Portrait from './Portrait'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Head, Grid, Tabs, Avatar, Follow, Connect, Empty } from './ui'
import { useKitchen } from './state'
import { Send, Moon, Sun } from 'lucide-react'

export function Login() {
  const { production, health, setToken } = useKitchen()
  const [error, fail] = useState('')
  return production ? (
    <a href="/auth/login" className="primary">
      Sign in with Cognito
    </a>
  ) : health.result?.mode === 'aws' ? (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault()
        const value = new FormData(e.currentTarget).get('code').trim()
        try {
          const res = await fetch('/api/community', { headers: { Authorization: 'Bearer ' + value } })
          if (!res.ok) throw Error()
          setToken(value)
          fail('')
        } catch {
          fail('Could not connect. Check the current local access code.')
        }
      }}
    >
      <label>
        Development access code
        <input type="password" name="code" autoComplete="off" required className="cloud-field" />
      </label>
      <p className="subtle">
        Use this session’s code from backend/.env.token. It stays in memory until reload.
      </p>
      <button className="primary">Connect</button>
      {error && <p role="alert">{error}</p>}
    </form>
  ) : (
    <p>Accounts require AWS mode and a running API.</p>
  )
}

export function Settings() {
  const { dark, setDark, production, logout, signed, send, me, person, say } = useKitchen()
  const who = person(me)

  return (
    <div className="page">
      <Head sprite="pot" title="Settings & privacy" tag="Your kitchen" />
      <div className="split">
        <div className="paper stack">
          <h2>{signed ? 'Account' : 'Connect your kitchen'}</h2>
          {signed ? (
            <>
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault()
                  const f = new FormData(e.currentTarget)
                  send('/profile', { name: f.get('name'), inbox: f.has('inbox'), avatar: f.has('removeAvatar') ? '' : f.get('avatar') || undefined }, () =>
                    say('Preferences saved.'),
                  )
                }}
              >
                <label>
                  Display name
                  <input
                    name="name"
                    required
                    defaultValue={who.name}
                    className="cloud-field"
                    maxLength={45}
                  />
                </label>
                {who.avatar&&<img src={who.avatar} alt="Profile photo" className="face"/>}
                <Portrait label="Profile photo (visible to people who can see your profile)" field="avatar"/>
                {who.avatar&&<label><input type="checkbox" name="removeAvatar"/> Remove profile photo</label>}
                <label className="check">
                  <input type="checkbox" name="inbox" defaultChecked={who.inbox} />
                  Allow direct messages
                </label>
                <button className="primary">Save settings</button>
              </form>
              <Link to="/studio" className="secondary">
                Open Recipe Studio
              </Link>
              {production ? (
                <form method="post" action="/auth/logout">
                  <button className="text-button">Sign out</button>
                </form>
              ) : (
                <button className="text-button" onClick={logout}>
                  Disconnect
                </button>
              )}
            </>
          ) : (
            <Login />
          )}
        </div>
        <div className="stack">
          <h2>Appearance</h2>
          <button className="secondary" onClick={() => setDark(!dark)}>
            {dark ? <Sun /> : <Moon />}
            {dark ? 'Switch to ivory' : 'Cinematic dark'}
          </button>
          <h3>Sharing is your choice</h3>
          <p>
            Recipes start in your family circle. Community posts are visible to other connected cooks.
            Original videos require separate permission. You can withdraw a post from its recipe page.
          </p>
          <p className="subtle">
            The starter cooks, generated photographs and sample stories are illustrative. Sample
            reactions, notes and named collections are stored in this browser. Private messages require
            another connected account.
          </p>
        </div>
      </div>
    </div>
  )
}
export function Profile({ id }) {
  const { posts, person, me, following } = useKitchen(),
    who = person(id)
  const [tab, choose] = useState('Recipes')
  const mine = posts.filter((p) => p.author === id)
  return (
    <div className="page">
      <div className="profile row wraprow">
        <Avatar who={who} />
        <div>
          <small className="kicker">{who.sample ? 'Sample creator' : 'Creator'}</small>
          <h1>{who.name}</h1>
          <p>
            {mine.length} recipes ·{' '}
            {who.sample
              ? following.includes(id)
                ? 'Followed on this device'
                : 'Sample kitchen'
              : who.followers + ' followers'}
          </p>
        </div>
        <Follow id={id} />
        {id === me ? (
          <Link className="secondary" to="/settings">
            Edit profile
          </Link>
        ) : (
          !who.sample &&
          who.inbox && (
            <Link to={'/messages?to=' + id} className="secondary">
              Message
            </Link>
          )
        )}
      </div>
      <Tabs
        items={['Recipes', 'Reels', 'Memories', ...(me === id ? ['Collections'] : [])]}
        value={tab}
        change={choose}
      />
      {tab === 'Collections' ? (
        <Link to="/book" className="primary">
          Open private collections
        </Link>
      ) : tab === 'Memories' ? (
        mine
          .filter((p) => p.memory)
          .map((p) => (
            <Link className="list-item block" key={p.id} to={'/story/' + p.id}>
              <h3>{p.title}</h3>
              <p>{p.memory}</p>
            </Link>
          ))
      ) : tab === 'Reels' ? (
        <>
          {mine
            .filter((p) => p.media)
            .map((p) => (
              <Link className="list-item block" key={p.id} to={'/story/' + p.id}>
                {p.title}
              </Link>
            ))}
          {!mine.some((p) => p.media) && <Empty title="No videos shared yet." />}
        </>
      ) : (
        <Grid items={mine} />
      )}
    </div>
  )
}
export function Inbox({ alerts = false }) {
  const { person, people, posts, me, messages, signed, action } = useKitchen()
  const [params, set] = useSearchParams()
  if (!signed)
    return (
      <div className="page">
        <Connect />
      </div>
    )
  const others = people.filter((p) => !p.sample && p.id !== me)
  const target = others.find((p) => p.id === params.get('to')) || others[0]
  const events = [
    ...others.filter((p) => p.followsYou).map((p) => ['/creator/' + p.id, p.name + ' follows you']),
    ...posts
      .filter((p) => p.author === me && (p.count || p.comments.length))
      .map((p) => [
        '/recipe/' + p.id,
        p.title + ' · ' + p.count + ' likes · ' + p.comments.length + ' comments',
      ]),
    ...messages
      .filter((m) => m.to === me)
      .map((m) => ['/messages?to=' + m.from, 'New message from ' + person(m.from).name]),
  ]
  return (
    <div className="page">
      <Head sprite={alerts?"bell":"heart"} title={alerts ? 'Notifications' : 'Messages'} tag="Your community" />
      {alerts ? (
        events.length ? (
          events.map(([to, text], i) => (
            <Link key={i} className="list-item block" to={to}>
              {text}
            </Link>
          ))
        ) : (
          <Empty title="You’re all caught up." />
        )
      ) : !target ? (
        <Empty title="No other connected cooks yet.">
          <p>Sample profiles cannot receive messages.</p>
        </Empty>
      ) : (
        <div className="split">
          <div className="stack">
            {others.map((p) => (
              <button
                key={p.id}
                className="by"
                aria-pressed={target === p}
                onClick={() => set({ to: p.id })}
              >
                <Avatar who={p} />
                {p.name}
              </button>
            ))}
          </div>
          <div className="paper stack">
            <h2>{target.name}</h2>
            {messages
              .filter((m) => m.to === target.id || m.from === target.id)
              .map((m) => (
                <p key={m._id}>
                  <b>{m.from === me ? 'You' : target.name}</b> {m.body}
                </p>
              ))}
            {target.inbox ? (
              <form
                className="row"
                onSubmit={(e) => {
                  e.preventDefault()
                  const f = e.currentTarget
                  action('message', target.id, null, new FormData(f).get('message'), () => f.reset())
                }}
              >
                <input
                  name="message"
                  className="cloud-field"
                  required
                  maxLength={1000}
                  placeholder="Write a message"
                />
                <button className="icon" aria-label="Send">
                  <Send />
                </button>
              </form>
            ) : (
              <p>Messages are turned off.</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
