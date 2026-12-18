import {useRef} from 'react'
import {useFrame} from '@react-three/fiber'
import {RoundedBox,Image} from '@react-three/drei'
function Box({p=[0,0,0],s,c='#743319'}){
 return <RoundedBox args={s} position={p} radius={.035} smoothness={2} castShadow><meshStandardMaterial color={c}/></RoundedBox>
}
function Ring({p,r=.13}){
 return <mesh position={p}><torusGeometry args={[r,.025,8,32]}/><meshStandardMaterial color="#efc472" metalness={.6}/></mesh>
}
const places=[[-1.35,.15,1.3],[0,1,0],[-.35,1.22,-1.52],[-1.72,.55,-1.22],[-1,2.3,-1.36],[1.95,.55,-.43],[1.83,1.93,-1.48],[.02,.38,1.43]]
function Thing({i,focus,hover,pick,children}){
 const ref=useRef()
 const active=i===focus
 useFrame(()=>{
   const mesh=ref.current
   mesh.position.y+=((places[i][1]+(active?.14:0))-mesh.position.y)*.13
   mesh.scale.setScalar(mesh.scale.x+((active?1.1:1)-mesh.scale.x)*.12)
 })
 return <group ref={ref} position={places[i]} onPointerOver={e=>{e.stopPropagation();hover(i)}} onPointerOut={()=>hover(null)} onClick={e=>{e.stopPropagation();pick(i)}}>
 {active&&<pointLight position={[0,.5,.7]} color="#ffd571" intensity={2}/>}
 {children}</group>
}
export default function Objects(props){
 const item=i=>({i,...props})
 useFrame(({camera})=>{
  const p=places[props.focus]
  camera.zoom+=((p?1.13:1)-camera.zoom)*.07
  camera.setViewOffset(1000,1000,(p?.[0]||0)*49,-((p?.[1]||1)-1)*55,1000,1000)
 })
 return <>
 <Thing {...item(0)}><group rotation={[.22,.3,0]}><Box s={[1.18,.16,.77]}/>{[-1,1].map(d=><group key={d} position={[d*.27,.11,0]} rotation-z={d*.15}>
 <Box s={[.54,.09,.72]} c="#ffe3aa"/>{[0,1,2,3].map(j=><Box key={j} p={[0,.05,j*.1-.17]} s={[.36,.01,.012]}/>)}</group>)}</group></Thing>
 {[1,4,6].map((i,k)=><Thing key={i} {...item(i)}><mesh><boxGeometry args={[[1.6,3.5,1.65][k],[2,.86,2][k],[1.5,.9,.28][k]]}/><meshBasicMaterial transparent opacity={0} depthWrite={false}/></mesh></Thing>)}
 <Thing {...item(2)}>{[0,3].map(i=><group key={i} position-x={i*.25}><Box s={[.71,.84,.08]} c="#d79548"/><Image url={'/tile'+i+'.webp'} position-z={.06} scale={[.6,.73]}/></group>)}</Thing>
 <Thing {...item(3)}><Box s={[1.2,.83,.48]}/><Box p={[0,0,.25]} s={[1.08,.68,.06]} c="#ca9152"/><Ring p={[-.19,0,.3]} r={.25}/>
 {[0,1,2,3,4].map(j=><Box key={j} p={[-.19,j*.085-.17,.31]} s={[.41,.03,.025]}/>)}<Ring p={[.32,.09,.31]}/></Thing>
 <Thing {...item(5)}><Box s={[.83,.96,.67]} c="#365947"/><Ring p={[0,.05,.35]} r={.32}/><Box p={[.04,.12,.38]} s={[.034,.31,.03]} c="#ffddb0"/>
 <mesh position-y={.54}><cylinderGeometry args={[.68,.27,.23,32]}/><meshStandardMaterial color="#dc9955"/></mesh></Thing>
 <Thing {...item(7)}><Box s={[.86,.54,.42]} c="#241a14"/><Box s={[.36,.13,.28]} p={[0,.3,0]} c="#dfba82"/><Ring p={[0,0,.28]} r={.205}/><Ring p={[0,0,.32]}/></Thing>
 </>
}
