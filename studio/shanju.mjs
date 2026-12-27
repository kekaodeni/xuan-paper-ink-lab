import {hand,black,seal} from './hand.mjs'
import {manuscript} from './lanting.mjs'
import {phrases} from './phrasing.mjs'

export const verses=[manuscript.map(r=>r.glyph).join('')]
export const placement=[
 // centre / cells per scan pixel / diameter / water / pigment
 [1518,513,3.89,74,.665,2.25],
 [1081,509,4.42,141,1,2.83],
 [649,505,4.03,106,.876,2.82],
 [236,509,3.62,105,.91,2.95]
]
const mid=a=>(Math.min(...a)+Math.max(...a))/2
const mix=(a,b,t)=>a+(b-a)*t
const limit=(a,b,c)=>Math.max(a,Math.min(b,c))

// Walk the spline by distance, independently of the annotation density.
// A pen slows down for the entry, compression and change of direction,
// then accelerates on the thin returning tip. Clock and pen see the same dt.
function motion({line,seconds},i,j,start){
 const [cx,cy,scale,size]=placement[i]
 const src=manuscript[i].strokes.flat()
 const ox=mid(src.map(k=>k[0])),oy=mid(src.map(k=>k[1]))
 const arc=[0]
 for(const [k,[x,y]] of line.entries())if(k)
  arc.push(arc[k-1]+scale*Math.hypot(x-line[k-1][0],y-line[k-1][1]))
 const length=arc.at(-1)
 const steps=Math.max(9,Math.ceil(length/5))
 const a=[]
 let idx=1
 for(let k=0;k<=steps;k++){
  const s=length*k/steps
  while(idx<line.length-1&&arc[idx]<s)idx++
  const u=(s-arc[idx-1])/(arc[idx]-arc[idx-1])
  const [x,y,w]=line[idx].map((b,h)=>mix(line[idx-1][h],b,u))
  a.push([cx+(x-ox)*scale,cy+(y-oy)*scale,w*scale])
 }
 const heading=(l,r)=>Math.atan2(a[r][1]-a[l][1],a[r][0]-a[l][0])
 const travel=[0]
 const pts=a.map(([x,y,width],k)=>{
  const l=Math.max(0,k-3),r=Math.min(steps,k+3)
  const theta=heading(l,r)
  const bend=k===0||k===steps?0:heading(k,r)-heading(l,k)
  const turn=Math.atan2(Math.sin(bend),Math.cos(bend))
  const t=k/steps
  const roll=3.7*Math.cos(Math.PI*t)+limit(-7,turn*4,7)
  const tiltX=5*Math.cos(theta)+roll*Math.sin(theta)
  const tiltY=-5*Math.sin(theta)+roll*Math.cos(theta)
  const press=(width*(.981+.105*j/phrases[i].lines.length)+.8)/(size*(1.046+.009*Math.abs(roll)))
  const pressure=limit(.004,press**(1/.77),.83)
  const tempo=(1+.85*Math.exp(-t*12)+.63*pressure+.57*Math.abs(turn))*(1-.37*t**4)
  if(k)travel.push(travel[k-1]+tempo)
  return {x,y:1024-y,pressure,tiltX,tiltY}
 })
 return pts.map((p,k)=>({...p,time:1000*(start+seconds*travel[k]/travel.at(-1))}))
}

// The opening fold of 朗 sits under a loaded tuft. Meter each
// contact on the left, letting the tip feed again as the belly drains.
// No refill or changes to the shaft, its pressure or the following 月.
const langLeft=[[.565,2.12],[.615,2.25],[.755,2.48],[.79,2.54],[.81,2.54],[.91,2.7]]
const finishes=new Map([[13,[69,.99]],[14,[71,1]],[24,[41,1.04]],[33,[47,1]],[34,[43,1.025]]])
export function shanju(){
 const marks=[],events=[]
 let t=.16,contacts=0,cursor=0
 for(const [i,{glyph,lines}] of phrases.entries()){
  if(i)t+=[0,.265,.29,.325][i]
  marks.push({text:glyph,at:t,contacts})
  const [,,,size,water,load]=placement[i]
  const settings={size,water,load,belly:black,tip:null,supply:'finite'}
  for(const [j,line] of lines.entries()){
   const pts=motion(line,i,j,t)
   // On the last short strokes bring a narrower bundle into contact.
   // Transfer through a firmer point at the same shaft positions, times
   // and nominal contact width. The finite reservoir is never reset.
   const gathered=finishes.get(contacts+1)
   let brush=settings
   if(i===1&&j<langLeft.length){
    const [water,load]=langLeft[j]
    brush={...settings,water,load}
   }
   if(gathered){
    const [breadth,feed]=gathered
    brush={...settings,size:breadth,water:1,load:3}
    for(const p of pts)p.pressure=Math.min(.84,p.pressure*(feed*size/breadth)**(1/.77))
   }
   pts.forEach((p,k)=>events.push({at:p.time*.001,p,dip:j===0&&k===0,
    brush:k===0?brush:null,end:k===pts.length-1}))
   contacts++
   t+=line.seconds+(j===lines.length-1?0:.053)
  }
 }
 // Keep the two existing relief impressions and their original contacts.
 const h=hand()
 h.rest(t+.47)
 h.mark('钤印')
 seal(h,149,805,59,'ink',-.029)
 h.rest(.41)
 h.mark('引首')
 seal(h,1694,265,39,'heading',-.033)
 const stamps=h.finish()
 for(const mark of stamps.marks)marks.push({...mark,contacts:contacts+mark.contacts})
 return {...stamps,marks,contacts:contacts+stamps.contacts,
  play(engine,seconds,hear){
   while(cursor<events.length&&events[cursor].at<=seconds){
    const {p,brush,dip,end}=events[cursor++]
    if(dip)engine.dip()
    hear?.(p,brush,end)
    if(brush)engine.beginStroke(p,brush)
    else engine.moveStroke(p)
    if(end)engine.endStroke()
   }
   return stamps.play(engine,seconds,hear)
  }}
}
