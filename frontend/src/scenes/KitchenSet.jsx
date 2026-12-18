import { useFrame } from '@react-three/fiber'
import { useMemo,useRef } from 'react'
import { Vector2 } from 'three'
import {Sparkles} from '@react-three/drei'

function Brick({p,s,color}){
  return <mesh position={p} receiveShadow castShadow><boxGeometry args={s}/><meshStandardMaterial color={color} roughness={.85}/></mesh>
}
function Pot({p,s=1,color='#ad6335',open=false}){
  const shape=useMemo(()=>[[0,0],[.48,0],[.63,.08],[.79,.4],[.72,.7],[.51,.86],[.44,1],[.57,1.08],[.57,1.15],[.49,1.15],[.45,1.08],[.4,1],[.4,.55],[0,.55]].map(([x,y])=>new Vector2(x,y)),[])
  return <group scale={s} position={p}>
    <mesh castShadow><latheGeometry args={[shape,44]}/><meshStandardMaterial color={color} metalness={.47} roughness={.35}/></mesh>
    {[.72,1.13].map((y,i)=><mesh key={y} rotation-x={Math.PI/2} position-y={y}>
      <torusGeometry args={[i?.55:.713,.024,8,44]}/><meshStandardMaterial color="#ffd790" metalness={.48}/>
    </mesh>)}
    {!open&&<mesh position-y={1.17} scale={[.52,.11,.52]}><sphereGeometry/><meshStandardMaterial color={color}/></mesh>}
  </group>
}
function Vapour(){
  const puff=useRef()
  useFrame(({clock})=>puff.current.children.forEach((mesh,i)=>{
    const phase=(clock.elapsedTime*.34+i/16)%1
    mesh.position.set(Math.sin(phase*6+i*.4)*phase*.38,phase*1.85,Math.cos(i)*.11)
    mesh.material.opacity=.036*Math.sin(phase*Math.PI)
    mesh.scale.setScalar(.13+phase*.18)
  }))
  return <group ref={puff}>{Array.from({length:16},(_,i)=><mesh key={i}><sphereGeometry args={[1,10,10]}/><meshBasicMaterial color="#fff3df" transparent depthWrite={false}/></mesh>)}</group>
}
export default function KitchenSet({pick}){
  return <group position={[0,-1.1,0]} rotation-x={.21}>
    <Brick p={[0,-.22,0]} s={[6,.44,3.6]} color="#823f22"/>
    {Array.from({length:12},(_,i)=><Brick key={i} p={[i*.5-2.75,.015,0]} s={[.487,.04,3.55]} color={i%2?'#af6133':'#b77342'}/>)}
    <Brick p={[0,1.6,-1.76]} s={[6,3.25,.16]} color="#a85335"/>
    <Brick p={[-2.94,1.6,0]} s={[.12,3.25,3.6]} color="#bf7443"/>
    <Brick p={[-1.07,1.9,-1.35]} s={[3.48,.12,.8]} color="#53311a"/>
    {Array.from({length:5},(_,i)=><Pot key={i} p={[-2.47+i*.67,1.97,-1.37]} s={i%2?.32:.43} color={i%2?'#d39440':'#904325'}/>)}
    <mesh position={[1.8,1.94,-1.62]}><planeGeometry args={[1.6,2]}/><meshBasicMaterial color="#ffe1a2"/></mesh>
    {Array.from({length:5},(_,i)=><Brick key={i} p={[1+i*.4,1.94,-1.57]} s={[.07,2,.07]} color="#613821"/>)}
    {Array.from({length:6},(_,i)=><Brick key={i} p={[1.8,.94+i*.4,-1.56]} s={[1.72,.07,.07]} color="#613821"/>)}
    <pointLight position={[1.65,2.3,-1]} color="#ffb750" intensity={9}/>
    <group onClick={e=>{e.stopPropagation();pick(0)}}>
      <mesh position-y={.24} castShadow><cylinderGeometry args={[.89,1,.42,32]}/><meshStandardMaterial color="#653522"/></mesh>
      <Pot p={[0,.5,0]} open/><mesh position-y={1.57}><cylinderGeometry args={[.4,.4,.04,32]}/><meshStandardMaterial color="#f3b029"/></mesh>
      <group position-y={1.66}><Vapour/></group>
    </group>
    <Pot p={[-2,.04,-.57]} s={1.32} color="#ba6435"/>
    <Pot p={[-1.35,.04,.59]} s={.6} color="#edaf49"/>
    <Pot p={[1.9,.04,-.57]} s={.89} color="#ae6932"/>
    {['#ffab23','#cc3e13','#94a14a'].map((c,i)=><group key={c} onClick={e=>{e.stopPropagation();pick(i+1)}} position={[.92+i*.72,.2,1.1]}>
      <mesh castShadow><cylinderGeometry args={[.325,.21,.3,32]}/><meshStandardMaterial color="#c69c51" metalness={.66}/></mesh>
      <mesh scale={[.29,.14,.29]} position-y={.16}><sphereGeometry/><meshStandardMaterial color={c}/></mesh>
    </group>)}
    <Sparkles count={65} opacity={.5} position={[0,1.5,0]} scale={[5,3,3]} color="#ffdb88" size={2}/>
  </group>
}
