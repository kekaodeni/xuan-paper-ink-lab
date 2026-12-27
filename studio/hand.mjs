// A score is a sequence of physical contacts, never outlines or pixel masks.
// Authored frame: 1792 × 1024, y down. Pressure and roll live at the knots.
export const soot='pine-soot',black='oil-soot',red='cinnabar',earth='ochre',blue='indigo'
const mix=(a,b,t)=>a+t*(b-a)
const clamp=t=>Math.max(0,Math.min(1,t))
const ease=t=>t*t*(3-2*t)
const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1])

// Limit the tangent on a short return so a loaded corner does not overshoot.
function path(points,roll,speed){
 const a=points.map(([x,y,p,ty=roll,tx=roll*.3])=>[x,y,p,ty,tx])
 const arc=[0],tape=[a[0]]
 for(let i=1;i<a.length;i++){
  const b=a[i-1],c=a[i],prev=a[i-2]??b,next=a[i+1]??c
  const length=distance(b,c)
  const r=1.44*length/Math.max(1,length+distance(prev,b))
  const s=1.44*length/Math.max(1,length+distance(c,next))
  const n=Math.max(2,Math.ceil(length/speed))
  for(let j=1;j<=n;j++){
   const t=j/n,u=1-t
   const pt=b.map((v,k)=>k>=2?mix(v,c[k],ease(t)):
    mix(v,c[k],ease(t))+t*u*(u*r*(c[k]-prev[k])-t*s*(next[k]-v)))
   const last=tape.at(-1)
   arc.push(arc.at(-1)+distance(last,pt)*(1+.36*(last[2]+pt[2]))+.15)
   tape.push(pt)
  }
 }
 return {tape,arc}
}

export function hand(scale=1,width=1792){
 const events=[],marks=[]
 let t=0,stamping=false,contacts=0
 const px=x=>width/2+(x-width/2)*scale,py=y=>512-(y-512)*scale
 const center=(x,y)=>[px(x),py(y)]
 function rest(seconds){t+=seconds}
 function mark(text,at=t){marks.push({at,text,contacts})}
 function dip(){events.push({at:t,dip:true})}
 function stroke(points,width,load=1,water=.4,belly=black,tip=null,roll=0,duration=.12,gap=.025,supply='continuous'){
  const settings={size:Math.max(1,width*scale),water,load,belly,tip,supply}
  const {tape,arc}=path(points,roll,Math.min(7,Math.max(2,width*.3)))
  for(const [i,[x,y,p,tiltY,tiltX]] of tape.entries()){
   const at=t+duration*arc[i]/arc.at(-1)
   events.push({at:stamping?t:at,settings:i?null:settings,stamp:stamping,end:i===tape.length-1,
    point:{x:px(x),y:py(y),pressure:clamp(p),tiltX,tiltY,time:at*1000}})
  }
  contacts++
  if(!stamping)t+=duration+gap
 }
 function print(draw){
  // A large white-letter stone settles into the sheet from the centre
  // outwards during the hand's rest. Keep each ridge whole, the final
  // contact on its original beat, and the sound at first compression.
  const first=events.length
  stamping=true
  draw(stroke)
  stamping=false
  const strokes=[]
  for(const event of events.splice(first)){
   if(event.settings)strokes.push([])
   strokes.at(-1).push(event)
  }
  if(strokes.length>40){
   const load=strokes.map(points=>{
    const a=points[0].point,b=points.at(-1).point
    return {points,x:(a.x+b.x)/2,y:(a.y+b.y)/2,cost:14+points.length}
   })
   const middle=k=>(Math.min(...load.map(r=>r[k]))+Math.max(...load.map(r=>r[k])))/2
   const cx=middle('x'),cy=middle('y')
   const reach=r=>Math.hypot(r.x-cx+.21*(r.y-cy),.89*(r.y-cy))
   load.sort((a,b)=>reach(a)-reach(b))
   const sum=load.reduce((s,a)=>s+a.cost,0)
   const beats=Math.min(16,Math.ceil(sum/265))
   const start=t-(beats-1)/60
   if(events.length&&events.at(-1).at>=start)throw Error('Insufficient rest before seal')
   let total=0
   for(const {points,cost} of load){
    const slot=Math.floor((total+cost/2)*beats/sum)
    const at=t-(beats-1-slot)/60
    for(const event of points){
     event.at=at
     event.point.time+=(at-t)*1000
     events.push(event)
    }
    total+=cost
   }
  }else for(const points of strokes)events.push(...points)
  events[first].press=true
  rest(.16)
 }
 function finish(lens){
  let cursor=0
  const zoom=1/scale
  const camera=lens??(()=>({center:[width/2,512],zoom}))
  const firstPress=events.find(e=>e.press)?.at
  return {duration:t,marks,contacts,zoom,camera,firstPress,play(engine,seconds,hear){
   while(cursor<events.length&&events[cursor].at<=seconds){
    const ev=events[cursor++]
    if(ev.dip){engine.dip();continue}
    const {point,settings,end}=ev
    if(!ev.stamp)hear?.(point,settings,end)
    else if(ev.press)hear?.(point,null,true,true)
    if(settings)engine.beginStroke(point,settings)
    else engine.moveStroke(point)
    if(end)engine.endStroke()
   }
   return cursor===events.length
  }}
 }
 return {scale,center,mark,dip,stroke,rest,print,finish,get time(){return t}}
}

export {seal} from './seals.mjs'
