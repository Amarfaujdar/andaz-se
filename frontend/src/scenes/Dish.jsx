import {useFrame} from '@react-three/fiber'
import {useRef} from 'react'
export default function Dish({items,selected,pick,explode}){
 const spins=useRef()
 useFrame((_,dt)=>{
  const g=spins.current
  if(!explode)g.rotation.y+=dt*.28
  g.children.forEach((o,i)=>{
   const a=i*2.4,r=explode?1.66:.8
   const y=explode?(i%5)*.54-.72:-1.17
   o.position.x+=(Math.cos(a)*r-o.position.x)*.09
   o.position.z+=(Math.sin(a)*r-o.position.z)*.09
   o.position.y+=(y-o.position.y)*.09
  })
 })
 return <group rotation-x={.45}>
 <mesh position-y={-1.65}><cylinderGeometry args={[1.9,1.14,.82,64]}/><meshStandardMaterial color="#ab552e" metalness={.58} roughness={.4}/></mesh>
 <mesh position-y={-1.22} rotation-x={Math.PI/2}><torusGeometry args={[1.88,.068,12,64]}/><meshStandardMaterial color="#f3ba66"/></mesh>
 <mesh position-y={-1.27}><cylinderGeometry args={[1.8,1.75,.04,48]}/><meshStandardMaterial color="#e69418"/></mesh>
 <group ref={spins}>{items.slice(0,30).map((v,i)=><mesh key={i} onClick={e=>{e.stopPropagation();pick(i)}} scale={selected===i?.38:.24}>
 {i%2?<dodecahedronGeometry/>:<sphereGeometry/>}
 <meshStandardMaterial color={['#98311e','#668645','#fff5be','#f7b72e'][i%4]} emissive={selected===i?'#753f11':'black'}/>
 </mesh>)}</group></group>
}
