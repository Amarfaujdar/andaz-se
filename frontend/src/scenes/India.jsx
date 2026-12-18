import { useMemo } from 'react'
import india from '@svg-maps/india'
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js'
const shades=['#a55132','#c1794b','#778060','#d59557','#495e47']
export default function MapModel({selected,pick}){
  const states=useMemo(()=>india.locations.map(loc=>{
    const path=new SVGLoader().parse('<svg xmlns="http://www.w3.org/2000/svg"><path d="'+loc.path+'"/></svg>').paths[0]
    return {...loc,shapes:SVGLoader.createShapes(path)}
  }),[])
  return <group rotation={[-.25,0,-.04]} scale={[.0075,-.0075,.0075]}>
    {states.map((s,i)=><mesh key={s.id} position={[-306,-348,selected===s.name?32:0]}
      onClick={e=>{e.stopPropagation();pick(s.name)}}>
      <extrudeGeometry args={[s.shapes,{depth:15,bevelSize:1,bevelThickness:2,bevelSegments:1,curveSegments:2}]}/>
      <meshStandardMaterial color={selected===s.name?'#ef9b28':shades[i%5]}/>
    </mesh>)}
  </group>
}
