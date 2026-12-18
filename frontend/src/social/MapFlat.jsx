import india from '@svg-maps/india'
import { useState } from 'react'
export default function MapFlat({ pick, region }) {
  const [query, set] = useState('')
  const choices = india.locations.filter((s) => s.name.toLowerCase().includes(query.toLowerCase()))
  return (
    <>
      <input
        type="search"
        value={query}
        placeholder="Find a state or territory"
        className="cloud-field"
        onChange={(e) => set(e.target.value)}
      />
      <select
        className="cloud-field"
        aria-label="Region"
        value={region}
        onChange={(e) => pick(e.target.value)}
      >
        <option value="">All regions</option>
        {choices.map((s) => (
          <option key={s.id}>{s.name}</option>
        ))}
      </select>
      <svg viewBox={india.viewBox} height="320" width="100%" aria-label="Illustrative culinary map">
        {india.locations.map((s) => (
          <path
            key={s.id}
            d={s.path}
            stroke="#faedcd"
            fill={s.name === region ? '#c35d38' : choices.includes(s) ? '#344d3b' : '#b29e81'}
            onClick={() => pick(s.name)}
            style={{ cursor: 'pointer' }}
          >
            <title>{s.name}</title>
          </path>
        ))}
      </svg>
    </>
  )
}
