import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox, Image } from '@react-three/drei'
function Box({ p = [0, 0, 0], s, c = '#743319' }) {
  return (
    <RoundedBox args={s} position={p} radius={0.035} smoothness={2} castShadow>
      <meshStandardMaterial color={c} />
    </RoundedBox>
  )
}
function Ring({ p, r = 0.13 }) {
  return (
    <mesh position={p}>
      <torusGeometry args={[r, 0.025, 8, 32]} />
      <meshStandardMaterial color="#efc472" metalness={0.6} />
    </mesh>
  )
}
const places = [
  [-1.35, 0.15, 1.3],
  [0, 1, 0],
  [0.54, 1.34, -1.36],
  [-1.57, 0.6, -0.1],
  [-1, 2.3, -1.36],
  [1.95, 0.55, -0.43],
  [1.83, 1.93, -1.48],
  [0.02, 0.38, 1.43],
]
function Thing({ i, focus, hover, pick, children }) {
  const ref = useRef()
  const active = i === focus
  useFrame(() => {
    const mesh = ref.current
    mesh.position.y += (places[i][1] + (active ? 0.14 : 0) - mesh.position.y) * 0.13
    mesh.scale.setScalar(mesh.scale.x + ((active ? 1.1 : 1) - mesh.scale.x) * 0.12)
  })
  return (
    <group
      ref={ref}
      position={places[i]}
      onPointerOver={(e) => {
        e.stopPropagation()
        hover(i)
      }}
      onPointerOut={() => hover(null)}
      onClick={(e) => {
        e.stopPropagation()
        pick(i)
      }}
    >
      {active && <pointLight position={[0, 0.5, 0.7]} color="#ffd571" intensity={2} />}
      {children}
    </group>
  )
}
export default function Objects(props) {
  const item = (i) => ({ i, ...props })
  useFrame(({ camera, size }) => {
    const p = places[props.focus]
    camera.zoom += ((p ? 1.13 : 1) * Math.min(1, (size.width / size.height) * 0.76) - camera.zoom) * 0.07
    camera.setViewOffset(
      size.width,
      size.height,
      (p?.[0] || 0) * size.width * 0.047,
      -((p?.[1] || 1) - 1) * size.height * 0.045,
      size.width,
      size.height,
    )
  })
  return (
    <>
      <Thing {...item(0)}>
        <group rotation={[0.22, 0.3, 0]}>
          <Box s={[1.18, 0.16, 0.77]} />
          {[-1, 1].map((d) => (
            <group key={d} position={[d * 0.27, 0.11, 0]} rotation-z={d * 0.15}>
              <Box s={[0.54, 0.09, 0.72]} c="#ffe3aa" />
              {[0, 1, 2, 3].map((j) => (
                <Box key={j} p={[0, 0.05, j * 0.1 - 0.17]} s={[0.36, 0.01, 0.012]} />
              ))}
            </group>
          ))}
        </group>
      </Thing>
      {[1, 4, 6].map((i, k) => (
        <Thing key={i} {...item(i)}>
          <mesh>
            <boxGeometry args={[[1.6, 3.5, 1.65][k], [2, 0.86, 2][k], [1.5, 0.9, 0.28][k]]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </Thing>
      ))}
      <Thing {...item(2)}>
        {[0, 3].map((i) => (
          <group key={i} position-x={i * 0.25}>
            <Box s={[0.71, 0.84, 0.08]} c="#d79548" />
            <Image url={'/tile' + i + '.webp'} position-z={0.06} scale={[0.6, 0.73]} />
          </group>
        ))}
      </Thing>
      <Thing {...item(3)}>
        <Box s={[1.2, 0.83, 0.48]} />
        <Box p={[0, 0, 0.25]} s={[1.08, 0.68, 0.06]} c="#ca9152" />
        <Ring p={[-0.19, 0, 0.3]} r={0.25} />
        {[0, 1, 2, 3, 4].map((j) => (
          <Box key={j} p={[-0.19, j * 0.085 - 0.17, 0.31]} s={[0.41, 0.03, 0.025]} />
        ))}
        <Ring p={[0.32, 0.09, 0.31]} />
      </Thing>
      <Thing {...item(5)}>
        <Box s={[0.83, 0.96, 0.67]} c="#365947" />
        <Ring p={[0, 0.05, 0.35]} r={0.32} />
        <Box p={[0.04, 0.12, 0.38]} s={[0.034, 0.31, 0.03]} c="#ffddb0" />
        <mesh position-y={0.54}>
          <cylinderGeometry args={[0.68, 0.27, 0.23, 32]} />
          <meshStandardMaterial color="#dc9955" />
        </mesh>
      </Thing>
      <Thing {...item(7)}>
        <Box s={[0.86, 0.54, 0.42]} c="#241a14" />
        <Box s={[0.36, 0.13, 0.28]} p={[0, 0.3, 0]} c="#dfba82" />
        <Ring p={[0, 0, 0.28]} r={0.205} />
        <Ring p={[0, 0, 0.32]} />
      </Thing>
    </>
  )
}
