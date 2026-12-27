// A matrix of raised ridges, pressed into the sheet by hand.print().
// Measurements below are proportions of a small stone, not texture
// coordinates. Every contact passes through the cinnabar bristle solver.
const red='cinnabar'
function stone(h,x,y,width,height,angle,carve){
 const c=Math.cos(angle),s=Math.sin(angle)
 h.print(line=>{
  const cut=(points,w,load=1.92,wet=.166)=>{
   const coords=points.map(([u,v,p=.84])=>{
    const a=(u-50)*width/100,b=(v-50)*height/100
    return [x+a*c-b*s,y+a*s+b*c,p]
   })
   line(coords,w*width/100,load,wet,red,null,-1,.16)
  }
  carve(cut,width)
 })
}

// Raised script on an oblong stone. A single spine rises through the
// two outer peaks. The moon below keeps an open foot and a curved back.
function heading(cut){
 cut([[49,2,.48],[23,3],[9,7],[5,16],[5,22,.4],[6,23,.28],[5,32,.74],[4,52],[5,63],[6,67,.59],[6,68,.1],[6,72,.74],[7,90,.68],[14,95],[34,97],[57,97,.66],[83,95],[93,90],[95,80],[95,67,.55],[96,49],[95,38,.75],[94,37,.12],[94,34,.68],[94,26],[95,12,.8],[86,6],[70,3],[48,3]],9.2,1.57)
 cut([[13,18,.55],[13,10],[26,7],[50,6,.63],[77,7],[87,10],[88,16,.48]],3.2)
 cut([[49,42],[49,37],[52,17],[51,13],[40,12,.62]],12.6)
 cut([[25,16,.67],[25,24],[24,32],[29,37],[50,39],[67,38],[74,35],[76,26],[74,15]],12.5)
 cut([[13,46,.46],[34,47],[64,47,.77],[86,46,.6]],4.15)
 cut([[18,86,.51],[24,83],[28,77],[30,64],[32,58],[42,55],[60,54],[71,57],[75,61],[75,80],[71,85],[53,86,.79]],12.6)
 cut([[29,65],[41,65],[58,64,.68]],10.3)
 cut([[29,75],[42,75],[58,73,.64]],10.25)
 cut([[19,89,.48],[33,91],[63,91,.6],[78,90],[87,85,.4]],4.8,1.65)
}

// A white-letter seal is a set of compressed lands separated by knife
// channels. Intersect each band of the stone with the inclined walls of
// those channels. The engine receives only open loaded brush contacts.
function recess(cut,d,grooves){
 const edges=[]
 for(const [radius,...points] of grooves){
  for(let i=1;i<points.length;i++){
   const [x,y]=points[i-1],[u,v]=points[i]
   const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/.68))
   for(let j=0;j<=n;j++)edges.push([x+(u-x)*j/n,y+(v-y)*j/n,radius])
  }
 }
 // Worn shoulders and small stone pits interrupt only the transfer
 // ridges they actually meet. No distress pattern in the colour shader.
 const pits=[[6,20,2.7],[8,18,1.1],[9.4,16,1.35],[77,5,1.45],[79,7,1.05],
  [63,88,1.3],[65,90,1],[63,90.3,.9],[94,32,1.25],[41,4,1.1],[51,6,1.65],
  [84,66,1.65],[83,64,1.1],[31,58,1],[23,88,1.12],[36,82,.87],[67,39,.99]]
 const rows=Math.round(d/1.13)
 const pitch=96/rows
 for(let j=0;j<rows;j++){
  const y=2+(j+.5)*pitch
  const shoulder=Math.max(0,Math.abs(y-50)-42)
  const notch=(v,w)=>Math.max(0,1-Math.abs(y-v)/w)
  const left=2+.115*shoulder**2+.63*Math.sin(j*.89)+3.6*notch(44,3)+1.8*notch(85,5)
  const right=98-.104*shoulder**2+.79*Math.cos(j*.53)-3.5*notch(77,4)-4*notch(24,2)
  const spans=[]
  for(const [x,v,r] of [...edges,...pits]){
   const q=(r+.28)**2-(v-y)**2
   if(q>0)spans.push([x-Math.sqrt(q),x+Math.sqrt(q)])
  }
  spans.sort((a,b)=>a[0]-b[0])
  function land(a,b){
   if(b-a<1.38)return
   // Lead in just enough to seat the hairs. Adjacent bands overlap.
   const run=b-a,points=[],n=Math.max(2,Math.ceil(run/4.2))
   for(let i=0;i<=n;i++){
    const u=a-1.03+(run+1.09)*i/n
    const scar=Math.exp(-(((u-22)/8)**2+((y-9)/2.2)**2))+.74*Math.exp(-(((u-90)/4)**2+((y-75)/7)**2))
    const notchTop=u=>Math.max(0,1-Math.abs(u-54)/10)
    const force=.73+.132*Math.cos(u*.33+y*.47)+.102*Math.sin(u*1.39-y*.13)-.47*scar-.43*notch(3,2.8)*notchTop(u)
    points.push([u,y+.31*Math.sin(u*.25+j*.88),force])
   }
   cut(points,pitch*1.7,1.19,.123)
  }
  let x=left
  for(const [a,b] of spans){
   if(a>x)land(x,Math.min(a,right))
   x=Math.max(x,b)
  }
  land(x,right)
 }
}

// Cubic knife runs in the face of the stone.
function bow(radius,a,b,c,d){
 const points=Array.from({length:25},(_,i)=>{
  const t=i/24,s=1-t
  return a.map((v,k)=>s*s*s*v+3*s*t*(s*b[k]+t*c[k])+t*t*t*d[k])
 })
 return [radius,...points]
}
// 墨: the fire dots fall into the spaces on either side of 土.
const ink=[
 [3.55,[49,12],[28,12],[21,14],[18,19],[18,28],[21,33],[26,35],[74,34],[81,32],[83,26],[82,18],[78,14],[72,12],[48,12]],
 [3.5,[50,12],[50,46]],[3.1,[31,20],[35,26]],[3.15,[68,20],[63,26]],
 [3.6,[12,46],[86,46]],
 [3.6,[23,54],[20,59],[13,64]],[3.45,[38,54],[34,60]],
 [3.5,[61,54],[65,60]],[3.6,[76,54],[79,60],[86,63]],
 [3.65,[50,56],[50,86]],[3.65,[24,71],[50,69],[76,70]],[3.65,[13,86],[86,86]]
]
// White 春. Separate the three terraces, extend the feet around
// the sun, and leave enough stone between the crossbar and the sides.
const spring=[
 [3.16,[22,16.5],[48,16],[77,15.4]],
 [3.06,[18,27.4],[79,26.6]],
 [3.54,[10,39],[59,38.6],[89,38.1]],
 bow(3.91,[48.6,10.8],[47,40.4],[35,52.9],[10.7,65.8]),
 bow(3.57,[59,39.9],[63,47],[76,57.3],[89.9,61.3]),
 [2.75,[82,58],[90,60.4]],
 [3.26,[32,57.4],[49,57],[68,56.5],[68.2,72],[68.4,86.9],[31.9,87.3],[31.8,56.4]],
 [2.99,[32.3,72.4],[57.7,71.9]],
 [2.49,[67.6,86.6],[68,89.2]]
]
// Use the same two stones as the calligraphy. Change only the transfer
// to the more absorbent sheets; never recut the characters to fit them.
export function seal(h,x,y,d,kind,angle=-.025,paper){
 if(kind==='heading'){
  if(paper==='raw-xuan')stone(h,x,y,d,d*1.94,angle,cut=>{
   heading((p,w,load=1.92)=>cut(p,w*.966,load*.9375,.082))
  })
  else stone(h,x,y,d,d*1.94,angle,heading)
 }else if(kind==='ink'){
  stone(h,x,y,d,d,angle,(cut,size)=>{
   const land=paper==='hemp-bark'?(p,w)=>cut(p,w*.96,1.14,.095):cut
   recess(land,size,ink)
  })
 }else if(kind==='spring')stone(h,x,y,57,59,angle,(cut,size)=>{
  const face=[...spring,[1.5,[68,4],[70,5]],[1.68,[8,30],[10,29]],
   [1.8,[95,82],[96,79]],[1.31,[9,85],[9.8,86]],[1.77,[79,96],[82,95]]]
  recess((p,w)=>cut(p,w*.92,1.06,.064),size,face)
 })
}
