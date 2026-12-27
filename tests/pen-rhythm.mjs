// Use the actual pen events, on a uniform distance grid.
// Exclude both seals, and never connect through a lift.
import assert from 'node:assert/strict'
const delta=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y)
const sum=a=>a.reduce((s,x)=>s+x,0)
const abs=a=>a.map(Math.abs)
function measure(points){
 const arc=[0],speed=[]
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],ds=delta(a,b)
  assert(ds>0&&b.time>a.time)
  arc.push(arc.at(-1)+ds)
  speed.push(ds/(b.time-a.time))
 }
 const length=arc.at(-1),count=Math.max(2,Math.round(length/5))
 const sections=[]
 let n=1
 for(let i=0;i<=count;i++){
  const target=length*i/count
  while(n<arc.length-1&&arc[n]<target)n++
  const u=(target-arc[n-1])/(arc[n]-arc[n-1])
  const lerp=k=>points[n-1][k]*(1-u)+points[n][k]*u
  sections.push({x:lerp('x'),y:lerp('y'),pressure:lerp('pressure')})
 }
 const angles=sections.slice(1).map((b,i)=>Math.atan2(b.y-sections[i].y,b.x-sections[i].x))
 const turns=angles.slice(1).map((a,i)=>Math.atan2(Math.sin(a-angles[i]),Math.cos(a-angles[i])))
 // Excess heading variation over each 30-cell window. A true single
 // corner can turn sharply without a penalty if it turns only one way.
 let bounce=0,back=0,pRipple=0
 for(let i=0;i+6<sections.length;i++){
  const t=turns.slice(i,i+5),f=sections.slice(i,i+7).map(v=>v.pressure)
  bounce+=sum(abs(t))-Math.abs(sum(t))
  pRipple+=sum(abs(f.slice(1).map((v,j)=>v-f[j])))-Math.abs(f[6]-f[0])
  if(delta(sections[i],sections[i+6])<.38*length*6/count)back++
 }
 const rate=run=>sum(run)/run.length
 const part=Math.ceil(speed.length*.18)
 return {length,ms:points.at(-1).time-points[0].time,bounce,back,pRipple,
  entry:rate(speed.slice(0,part)),exit:rate(speed.slice(-part)),peak:Math.max(...speed),windows:count-5}
}
export function rhythm(track){
 const lines=[]
 let active=null
 track.play({dip(){},beginStroke(p,o){active=o.belly==='oil-soot'?[p]:null},
  moveStroke(p){active?.push(p)},endStroke(){if(active)lines.push(measure(active));active=null}},track.duration+1)
 const letters=track.marks.slice(0,4).map(({text,at,contacts},i)=>{
  const passes=lines.slice(contacts,track.marks[i+1].contacts)
  const total=k=>sum(passes.map(p=>p[k]))
  return {text,at,contacts,ms:total('ms'),length:total('length'),
   change:180*total('bounce')/Math.PI/total('windows'),pressure:total('pRipple')/total('windows'),
   back:total('back'),passes}
 })
 return {duration:track.duration,letters}
}
