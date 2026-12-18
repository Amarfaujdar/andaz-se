import { lazy, Suspense, useState } from 'react'
import { Scene } from '../scenes/Scene'
import { useReducedMotion } from 'motion/react'
const Flat = lazy(() => import('./MapFlat'))
export default function MapChoice({ pick, region }) {
  const reduced = useReducedMotion()
  const [flat, set] = useState(
    reduced || navigator.connection?.saveData || navigator.hardwareConcurrency <= 2,
  )
  return (
    <div>
      <button className="text-button" onClick={() => set(!flat)}>
        {flat ? 'Switch to 3D' : 'Switch to searchable 2D map'}
      </button>
      {flat ? (
        <Suspense fallback={<p>Loading regions…</p>}>
          <Flat pick={pick} region={region} />
        </Suspense>
      ) : (
        <div className="scene">
          <Scene type="map" pick={pick} selected={region} />
        </div>
      )}
    </div>
  )
}
