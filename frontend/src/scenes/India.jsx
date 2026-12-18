import { useFrame } from '@react-three/fiber'
import { Box3 } from 'three'
import { useMemo, useRef } from 'react'
import india from '@svg-maps/india'
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js'
const shades = ['#a55132', '#c1794b', '#778060', '#d59557', '#495e47']
export default function MapModel({ selected, pick }) {
  const states = useMemo(
    () =>
      india.locations.map((loc) => {
        const path = new SVGLoader().parse(
          '<svg xmlns="http://www.w3.org/2000/svg"><path d="' + loc.path + '"/></svg>',
        ).paths[0]
        return { ...loc, shapes: SVGLoader.createShapes(path) }
      }),
    [],
  )
  const group = useRef()
  const center = useMemo(() => {
    const s = states.find((s) => s.name === selected)
    if (!s) return null
    const box = new Box3()
    s.shapes.forEach((shape) =>
      shape.getPoints().forEach((p) => box.expandByPoint({ x: p.x, y: p.y, z: 0 })),
    )
    return [(box.min.x + box.max.x) / 2 - 306, 348 - (box.min.y + box.max.y) / 2]
  }, [states, selected])
  useFrame(({ camera }) => {
    camera.zoom += ((center ? 1.6 : 1) - camera.zoom) * 0.085
    camera.updateProjectionMatrix()
    group.current.position.x += (-(center?.[0] || 0) * 0.006 - group.current.position.x) * 0.09
    group.current.position.y += (-(center?.[1] || 0) * 0.006 - group.current.position.y) * 0.09
  })
  return (
    <group ref={group} rotation={[-0.25, 0, -0.04]} scale={[0.0075, -0.0075, 0.0075]}>
      {center && (
        <group position={[center[0], -center[1], 70]} rotation-x={Math.PI / 2}>
          <mesh>
            <cylinderGeometry args={[21, 13, 13, 32]} />
            <meshStandardMaterial color="#b35c38" />
          </mesh>
          <mesh position-y={7}>
            <sphereGeometry args={[15, 16, 10]} />
            <meshStandardMaterial color="#ffd472" />
          </mesh>
        </group>
      )}
      {states.map((s, i) => (
        <mesh
          key={s.id}
          position={[-306, -348, selected === s.name ? 32 : 0]}
          onClick={(e) => {
            e.stopPropagation()
            pick(s.name)
          }}
        >
          <extrudeGeometry
            args={[
              s.shapes,
              { depth: 15, bevelSize: 1, bevelThickness: 2, bevelSegments: 1, curveSegments: 2 },
            ]}
          />
          <meshStandardMaterial color={selected === s.name ? '#ef9b28' : shades[i % 5]} />
        </mesh>
      ))}
    </group>
  )
}
