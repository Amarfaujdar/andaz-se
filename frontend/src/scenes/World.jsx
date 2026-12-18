import KitchenSet from './KitchenSet'
import {Canvas,useFrame} from '@react-three/fiber'
import {Float,OrbitControls,Html,Line,Sparkles} from '@react-three/drei'
import {useRef,useMemo,useEffect} from 'react'
import {Shape} from 'three'
import { lazy,Suspense } from 'react'
const MapModel=lazy(()=>import('./India'))

const hues=['#edaf28','#ac381e','#795035','#bf9156','#392514','#6d743b','#9da76a']
function Kitchen(){
  const group=useRef()
  const aim=useRef(0)
  useEffect(()=>{
    const move=e=>{aim.current=e.clientX/window.innerWidth-.5}
    window.addEventListener('pointermove',move)
    return ()=>window.removeEventListener('pointermove',move)
  },[])
  const leaf=useMemo(()=>{
    const shape=new Shape()
    shape.moveTo(0,0);shape.bezierCurveTo(-.6,.17,-.4,.86,0,1.4);shape.bezierCurveTo(.5,.7,.48,.2,0,0)
    return shape
  },[])
  useFrame(({clock,camera})=>{
    camera.position.x+=(aim.current*.95-camera.position.x)*.035
    group.current.rotation.y=Math.sin(clock.elapsedTime*.35)*.08
    group.current.rotation.x=Math.cos(clock.elapsedTime*.2)*.04
  })
  return <group ref={group}>
    <Sparkles count={95} scale={[20,6,3]} color="#ffce79" size={2.3} speed={.35} opacity={.62}/>
    {[[.6,1.55,.21],[-.8,-1.55,.17],[5.85,1.26,.26],[1.34,1.96,.14],[6.3,-.36,.18]].map(([x,y,s],i)=>
      <Float key={i} speed={1.3+i*.09} rotationIntensity={1.7} floatIntensity={1.3} position={[x,y,0]}>
        <mesh rotation={[i*.32,.2,i*1.4-.77]} scale={s}>
          <extrudeGeometry args={[leaf,{depth:.02,bevelThickness:.03,bevelSize:.02,bevelSegments:2}]}/>
          <meshStandardMaterial color={i%2?'#a84c13':'#788535'} roughness={.55}/>
        </mesh>
      </Float>)}
  </group>
}
function Spices({pick,selected}){
  return <group rotation={[.65,0,0]}>
    <mesh><cylinderGeometry args={[2.23,2.1,.45,64]}/><meshStandardMaterial color="#be7c42" metalness={.63} roughness={.32}/></mesh>
    {hues.map((color,i)=>{
      const angle=i*Math.PI/3
      return <group key={color} position={[i?Math.cos(angle)*1.4:0,selected===i?.82:.41,i?Math.sin(angle)*1.4:0]} onClick={e=>{e.stopPropagation();pick(i)}}>
        <mesh><cylinderGeometry args={[.68,.55,.68,48]}/><meshStandardMaterial color="#dfae68" metalness={.68} roughness={.26}/></mesh>
        <mesh position={[0,.34,0]} scale={[1,.36,1]}><sphereGeometry args={[.61,40,22]}/><meshStandardMaterial color={color} roughness={1}/></mesh>
      </group>
    })}
  </group>
}
function Tree({nodes,pick}){
  const points=nodes.map((n,i)=>[Math.cos(i*2.4)*(1.35+i*.08),2-i*.45,Math.sin(i*2.4)*1.6])
  return <group>
    <mesh position={[0,-1.55,0]}><cylinderGeometry args={[.1,.22,2.4,20]}/><meshStandardMaterial color="#815437"/></mesh>
    {points.map((p,i)=>{
      const parent=nodes.findIndex(n=>n._id===nodes[i].parent)
      return <group key={i}>
        <Line points={[points[parent]||[0,-1,0],p]} lineWidth={4} color="#966339"/>
        <mesh position={p}><sphereGeometry args={[.34,24,20]}/><meshStandardMaterial color={hues[i%7]}/></mesh>
        <Html center position={p}><button className="node" onClick={()=>pick(nodes[i])}>{nodes[i].name}</button></Html>
      </group>
    })}
  </group>
}
export default function World(props){
  const kitchen=props.type==='kitchen'
  return <Canvas frameloop={['map','tree','spices'].includes(props.type)?'demand':'always'} shadows={props.type==='room'} dpr={[1,1.4]} camera={{position:[0,0,7.4],fov:43}} gl={{alpha:true,antialias:true}}>
    <ambientLight intensity={1.3}/><directionalLight castShadow={props.type==='room'} position={[4,8,6]} intensity={2.3} color="#fff2d0"/>
    <pointLight position={[-3,4,3]} intensity={25} color="#ffbb7a"/>
    {kitchen?<Kitchen/>:props.type==='room'?<KitchenSet {...props}/>:props.type==='map'?<Suspense fallback={null}><MapModel {...props}/></Suspense>:props.type==='tree'?<Tree {...props}/>:<Spices {...props}/>}
    {!kitchen&&<OrbitControls enablePan={false} enableZoom={false} enableDamping minPolarAngle={.46} maxPolarAngle={1.93}/>}
  </Canvas>
}
