import Core from './Core'
import Dish from './Dish'
import KitchenSet from './KitchenSet'
import { Canvas, useFrame } from '@react-three/fiber'
import { Float, OrbitControls, Html, Line, Sparkles } from '@react-three/drei'
import { useRef, useMemo, useEffect } from 'react'
import { Shape } from 'three'
import { lazy, Suspense } from 'react'
const MapModel = lazy(() => import('./India'))

const hues = ['#edaf28', '#ac381e', '#795035', '#bf9156', '#392514', '#6d743b', '#9da76a']
function Kitchen() {
  const group = useRef()
  const aim = useRef(0)
  useEffect(() => {
    const move = (e) => {
      aim.current = e.clientX / window.innerWidth - 0.5
    }
    window.addEventListener('pointermove', move)
    return () => window.removeEventListener('pointermove', move)
  }, [])
  const leaf = useMemo(() => {
    const shape = new Shape()
    shape.moveTo(0, 0)
    shape.bezierCurveTo(-0.6, 0.17, -0.4, 0.86, 0, 1.4)
    shape.bezierCurveTo(0.5, 0.7, 0.48, 0.2, 0, 0)
    return shape
  }, [])
  useFrame(({ clock, camera }) => {
    camera.position.x += (aim.current * 0.95 - camera.position.x) * 0.035
    group.current.rotation.y = Math.sin(clock.elapsedTime * 0.35) * 0.08
    group.current.rotation.x = Math.cos(clock.elapsedTime * 0.2) * 0.04
  })
  return (
    <group ref={group}>
      <Sparkles count={95} scale={[20, 6, 3]} color="#ffce79" size={2.3} speed={0.35} opacity={0.62} />
      {[
        [0.6, 1.55, 0.21],
        [-0.8, -1.55, 0.17],
        [5.85, 1.26, 0.26],
        [1.34, 1.96, 0.14],
        [6.3, -0.36, 0.18],
      ].map(([x, y, s], i) => (
        <Float
          key={i}
          speed={1.3 + i * 0.09}
          rotationIntensity={1.7}
          floatIntensity={1.3}
          position={[x, y, 0]}
        >
          <mesh rotation={[i * 0.32, 0.2, i * 1.4 - 0.77]} scale={s}>
            <extrudeGeometry
              args={[leaf, { depth: 0.02, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 2 }]}
            />
            <meshStandardMaterial color={i % 2 ? '#a84c13' : '#788535'} roughness={0.55} />
          </mesh>
        </Float>
      ))}
    </group>
  )
}
function Spices({ pick, selected }) {
  return (
    <group rotation={[0.65, 0, 0]}>
      <mesh>
        <cylinderGeometry args={[2.23, 2.1, 0.45, 64]} />
        <meshStandardMaterial color="#be7c42" metalness={0.63} roughness={0.32} />
      </mesh>
      {hues.map((color, i) => {
        const angle = (i * Math.PI) / 3
        return (
          <group
            key={color}
            position={[
              i ? Math.cos(angle) * 1.4 : 0,
              selected === i ? 0.82 : 0.41,
              i ? Math.sin(angle) * 1.4 : 0,
            ]}
            onClick={(e) => {
              e.stopPropagation()
              pick(i)
            }}
          >
            <mesh>
              <cylinderGeometry args={[0.68, 0.55, 0.68, 48]} />
              <meshStandardMaterial color="#dfae68" metalness={0.68} roughness={0.26} />
            </mesh>
            <mesh position={[0, 0.34, 0]} scale={[1, 0.36, 1]}>
              <sphereGeometry args={[0.61, 40, 22]} />
              <meshStandardMaterial color={color} roughness={1} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}
function Tree({ nodes, pick }) {
  const points = nodes.map((n, i) => [
    Math.cos(i * 2.4) * (1.35 + i * 0.08),
    2 - i * 0.45,
    Math.sin(i * 2.4) * 1.6,
  ])
  return (
    <group>
      <mesh position={[0, -1.55, 0]}>
        <cylinderGeometry args={[0.1, 0.22, 2.4, 20]} />
        <meshStandardMaterial color="#815437" />
      </mesh>
      {points.map((p, i) => {
        const parent = nodes.findIndex((n) => n._id === nodes[i].parent)
        return (
          <group key={i}>
            <Line points={[points[parent] || [0, -1, 0], p]} lineWidth={4} color="#966339" />
            <mesh position={p}>
              <sphereGeometry args={[0.34, 24, 20]} />
              <meshStandardMaterial color={hues[i % 7]} />
            </mesh>
            <Html center position={p}>
              <button className="node" onClick={() => pick(nodes[i])}>
                {nodes[i].photo && <img src={nodes[i].photo} alt="" />}
                {nodes[i].name}
              </button>
            </Html>
          </group>
        )
      })}
    </group>
  )
}
export default function World(props) {
  const kitchen = props.type === 'kitchen'
  return (
    <Canvas
      frameloop={
        ['tree', 'spices'].includes(props.type) || (props.type === 'engine' && !props.running)
          ? 'demand'
          : 'always'
      }
      shadows={props.type === 'room'}
      dpr={[1, 1.4]}
      camera={{ position: [0, 0, 7.4], fov: 43 }}
      gl={{ alpha: true, antialias: true }}
    >
      <ambientLight intensity={1.3} />
      <directionalLight
        castShadow={props.type === 'room'}
        position={[4, 8, 6]}
        intensity={2.3}
        color="#fff2d0"
      />
      <pointLight position={[-3, 4, 3]} intensity={25} color="#ffbb7a" />
      {props.type === 'engine' ? (
        <Core {...props} />
      ) : props.type === 'dish' ? (
        <Dish {...props} />
      ) : kitchen ? (
        <Kitchen />
      ) : props.type === 'room' ? (
        <KitchenSet {...props} />
      ) : props.type === 'map' ? (
        <Suspense fallback={null}>
          <MapModel {...props} />
        </Suspense>
      ) : props.type === 'tree' ? (
        <Tree {...props} />
      ) : (
        <Spices {...props} />
      )}
      {!kitchen && (
        <OrbitControls
          enablePan={false}
          enableZoom={false}
          enableDamping
          minPolarAngle={0.46}
          maxPolarAngle={1.93}
        />
      )}
    </Canvas>
  )
}
