// Fourth folio only. Read each gesture in the direction of writing. The
// first value is an index in the measured stroke, not a drawing coordinate.
// w sets the intended width (scan pixels) before physical depletion. The
// optional du,dv open counters or release a tip just outside a worn edge.
// Terminal reversals along the other side of the same mark are omitted.
import {manuscript} from './lanting.mjs'

// Beats in seconds include pen contact only. Time inside a beat follows
// pressure, turn and distance. Preserve the three genuine returning hooks.
const cues=[
 [ // 天 · let both arms leave the crossing in one sweep
  [.31,[0,.7],[4,6],[11,9.1],[17,10.6],[21,7.9],[23,.85,.3,2.1]],
  [.38,[0,.7],[6,8.3],[13,7.3],[21,8.2],[26,10.2,0,-.6],[29,7.9,1,.1],[30,.67,4.4,2.7]],
  [.64,[0,.6],[4,3.1],[8,6.5],[16,7.1],[24,7.6],[33,8.7],[41,8.3],[49,5.9],[56,.3,-.4,2.2]],
  [.45,[0,2.9],[6,4.1],[17,6],[26,9.5],[31,10.9],[36,7.7,0,1.5],[42,.22,3.3,-2.8]]
 ],
 [ // 朗 · a single lift through the lower left, then a light side dot
  [.26,[0,.6],[8,8.6],[14,12.4],[18,10.1],[22,1.2]],
  [.56,[0,2],[5,9.1],[14,7.1],[19,9.2],[22,8.3],[29,7.2],[37,6.9],[40,5.3],[48,4.3],[55,.4]],
  [.18,[0,.5],[4,3.7],[10,5],[14,1.1]],
  [.15,[0,.4],[5,2.7],[9,3.4],[11,.7]],
  [.52,[0,.45],[4,5.4],[12,4.6],[24,4],[35,4.3],[39,6],[41,6.5,0,-.4],[44,4.7],[52,3.2],[58,.35,1,-1.5]],
  [.135,[0,.7,-1,-.7],[3,3.6,.2,-.8],[5,4.35,1.3,-.3],[7,.5,3,.3]],
  [.37,[0,.5],[3,3],[9,5.3],[18,5.9],[25,6.7],[30,6.2],[33,.24,-2,1.1]],
  [.68,[0,.8],[6,5.9],[13,7.1],[16,9.1,1,-.6],[21,8.7,1],[32,7.5],[47,7.5],[53,8.3,0,-.3],[57,7.6,-.2,-.5],[61,5.4,-3.7,1.9],[68,3.3,-1,2],[79,.22,0,1.1]],
  [.19,[0,3.2,-.7],[4,6.6],[9,6.2],[12,2.6,1]],
  [.17,[0,2,-.9],[5,5.7,0,-.2],[9,6.1],[11,2.3,2]]
 ],
 [ // 氣 · an unbroken outside arc. Separate the two upper strokes of 米
  [.205,[1,.62,-.8,-3.1],[4,8.9,-.7,-.5],[7,8.6,.7,.6],[10,6.5],[13,.35]],
  [.255,[0,1.1,-3.3,-.4],[6,4.1,-1,-.6],[10,7.1,.1,-.5],[13,7.3,.2,1.2],[17,3.1,1,2.5],[27,.24,.5,0]],
  [.235,[0,.65],[3,3.7],[8,5],[16,7.2],[20,7.3],[21,.7,1]],
  [.91,[8,.65,-.9],[12,5.6],[22,5],[31,6.2],[36,9.55],[40,7.9],[49,6.6],[56,6.4],[64,6.6],[71,7.5],[77,7.7],[81,7.8,0,-.2],[84,6.4,.6,-.3],[91,5.3,.4,.2],[98,2.7,.2,-.5],[103,.18,1,-1.5]],
  [.155,[0,.6,-2,-5.1],[3,6.4,.3,-3.5],[6,7.6,1,-2.1],[11,2,1.3,.4],[12,.4,-.5,-.3]],
  [.22,[0,1,2,-.5],[3,6.5,2],[8,4.1,1,1],[14,3.2,-.7,-1.7],[20,.28]],
  [.34,[0,.75],[6,6.7],[14,5.7],[20,4.6],[28,5.5],[31,6.7],[33,.8,1.1]],
  [.325,[0,1.4,-.2,-2],[3,6.5],[7,6.9],[14,5.8],[22,6.1],[28,7.2],[31,7],[35,3.8,-1,1.6],[39,.24]],
  [.165,[0,1,5,-5],[2,4.1,3,-3],[4,6.4,-1,-1],[6,6.5,-3,0],[8,.65,-6,2]],
  [.206,[0,1.3,-5,.3],[4,3.6,-2,1.8],[9,5.8,-.3,2],[12,6.2,0,1.7],[15,.26,2,1]]
 ],
 [ // 清 · spread the water radical, and turn directly into the rising stroke
  [.197,[0,.85,-3.2,-4],[3,5.2,-2,-.9],[6,9.4,-.5,.6],[9,10.4,-.7,2.3],[11,1.3,-1,5]],
  [.48,[0,.95,-4.4,-3.2],[5,7.4,-4,-.5],[9,8.9,-3,.2],[14,6.4,-3.2],[20,5,-2.8],[26,4.6,-2],[32,7.3,-1.6],[35,7.4,-1],[40,4.8],[46,.23,1.4,-1.5]],
  [.26,[0,.45,-1],[7,3.5],[14,5.1],[19,5.8],[21,.85,1]],
  [.29,[0,.7,-1],[6,6.6],[13,7.4],[20,6.7],[24,9.6],[27,1,1]],
  [.395,[0,.7],[5,7.7],[9,10.4],[18,8.5],[28,7.5],[36,6.9],[42,1.1]],
  [.43,[8,1,-1,.5],[12,7.8],[23,5.8],[33,5.7],[40,7.2],[45,8.4,1],[47,1.3,2]],
  [.26,[0,1.2],[6,4.7],[14,7.2],[21,8.4],[25,.6]],
  [.59,[0,.6,-1],[9,5.5,1],[16,7.6,1.9],[20,7.6,2.2],[29,7.2,2.7],[39,7.1,3],[45,7.6,3],[48,7.4,2,-.9],[51,5.2,2,-.1],[59,.2]],
  [.157,[0,2],[4,5.7,1,-1],[7,6.5,3,-1],[11,3.1,3,-1],[15,.6,3,-1]],
  [.134,[0,2.3],[3,5.3],[6,5.8,1],[8,.5,3]]
 ]
]

// Centripetal cubic Hermite with shared directions. A square shoulder
// shortens the handles on BOTH sides of the turn. Width has a separate
// monotone interpolant so pressure cannot bounce past a local extremum.
const length=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1])
const mix=(a,b,t)=>a+(b-a)*t
function curve(keys){
 const last=keys.length-1
 const t=[0]
 for(let j=1;j<=last;j++)t.push(t[j-1]+Math.sqrt(length(keys[j-1],keys[j])))
 const slopes=keys.map((p,i)=>{
  const l=Math.max(i-1,0),r=Math.min(i+1,last)
  if(l===i||r===i)return p.map((_,k)=>(keys[r][k]-keys[l][k])/(t[r]-t[l]))
  const a=t[i]-t[l],b=t[r]-t[i]
  return p.map((v,k)=>{
   const d=(v-keys[l][k])/a,e=(keys[r][k]-v)/b
   return k===2?(d*e>0?2*d*e/(d+e):0):(d*b+e*a)/(a+b)
  })
 })
 const points=[keys[0]]
 for(let i=1;i<=last;i++){
  const a=keys[i-1],b=keys[i],span=t[i]-t[i-1]
  const steps=Math.max(4,Math.ceil(length(a,b)*2))
  for(let k=1;k<=steps;k++){
   const u=k/steps,v=1-u
   points.push(a.map((x,j)=>mix(x,b[j],u*u*(3-2*u))+span*u*v*(v*slopes[i-1][j]-u*slopes[i][j])))
  }
 }
 return points
}

export const phrases=manuscript.map(({glyph,strokes},i)=>{
 const lines=cues[i].map(([seconds,...keys],j)=>{
  const scan=strokes[j]
  const chosen=keys.map(([k,width,dx=0,dy=0])=>{
   const [x,y]=scan[k]
   return [x+dx,y+dy,width]
  })
  return {seconds,keys,chosen,line:curve(chosen)}
 })
 return {glyph,lines}
})
