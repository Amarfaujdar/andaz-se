import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
export default function Core({ running }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (running) ref.current.rotation.y = clock.elapsedTime
  })
  return (
    <group ref={ref}>
      <mesh>
        <icosahedronGeometry args={[1.12, 1]} />
        <meshStandardMaterial color="#ed9f40" metalness={0.5} roughness={0.25} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} rotation={[0.4 + i * 1.1, i * 0.88, 0.5]}>
          <torusGeometry args={[1.7 + i * 0.24, 0.035, 12, 80]} />
          <meshStandardMaterial color="#ffd787" />
        </mesh>
      ))}
    </group>
  )
}
