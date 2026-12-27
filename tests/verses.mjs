// Verify the actual score sent to the brush, including dry-to-wet reloads.
// Distances are centreline measurements. They are not raster glyph sizes.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {phrases} from '../studio/phrasing.mjs'
import {rhythm} from './pen-rhythm.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {score} from '../studio/repertoire.mjs'
import {verses,placement} from '../studio/shanju.mjs'
import {manuscript} from '../studio/lanting.mjs'
const expected=['天朗氣清']
assert.deepEqual(verses,expected)
const digest=[
 "2efa283309769bec51a3c998d215e356791a09a58653df2fa618f5a805b96005",
 "e76d0aa429a309dcc3412261ac7daf792e05f5c0463d7d284150ef6b4d780da1",
 "21b69c0aa5d1d8bef8c1f486cd61f9229038b6ed780c6fec2f68a6c8a43c7afe",
 "79835b10cf45b7b2d6b985f130cd52c40c54cb4bc15afc19ea2c3ced524ca9c6"
]
// Pin every camera sample, brush movement, dip and impression at 60 Hz.
function trace(track){
 const h=createHash('sha256'),count={}
 const e=Object.fromEntries(['beginStroke','moveStroke','endStroke','dropWater','dip'].map(k=>[k,(...args)=>{
  h.update(JSON.stringify([k,...args]))
  count[k]=(count[k]??0)+1
 }]))
 const steps=Math.ceil(track.duration*60)+7
 for(let f=0;f<steps;f++){
  h.update(JSON.stringify([f,track.camera?.(f/60)]))
  track.play(e,f/60)
 }
 return {duration:track.duration,steps,count,sha256:h.digest('hex')}
}
const streams=digest.map((key,id)=>{
 const row=trace(score(id))
 assert.equal(row.sha256,key,'Changed stroke or camera sequence in demo '+(id+1))
 return row
})
const track=score(3)
const marks=track.marks
assert.deepEqual(marks.slice(0,4).map(x=>x.text),[...expected.join('')])
assert.deepEqual(marks.slice(4).map(x=>x.text),['钤印','引首'])
assert(marks.every((m,i)=>i===0||m.at>marks[i-1].at&&m.contacts>marks[i-1].contacts))
const ink=marks.map(m=>({name:m.text,strokes:0,samples:0,start:Infinity,end:0,
 left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity,peak:0}))
const breaks=[],samples=[]
let started=0,ended=0,pointCount=0,load=0,current,down=false,index=-1
const write={
 dip(){
  assert(!down)
  breaks.push(started)
  load++
 },
 beginStroke(p,b){
  assert(!down)
  down=true
  index=marks.findLastIndex(m=>m.contacts<=started)
  current=ink[index]
  if(index<4)assert(b.belly==='oil-soot'&&b.supply==='finite')
  else assert.equal(b.belly,'cinnabar')
  current.load??=load
  current.lastLoad=load
  if(index<4)samples.push([])
  started++
  current.strokes++
  write.moveStroke(p)
 },
 moveStroke(p){
  assert(down)
  assert([p.x,p.y,p.time,p.pressure,p.tiltX,p.tiltY].every(Number.isFinite))
  assert(p.pressure>=0&&p.pressure<=1&&p.x>0&&p.x<1792&&p.y>0&&p.y<1024)
  if(index<4)samples.at(-1).push([p.x,1024-p.y])
  pointCount++
  current.samples++
  current.left=Math.min(current.left,p.x)
  current.right=Math.max(current.right,p.x)
  current.top=Math.min(current.top,1024-p.y)
  current.bottom=Math.max(current.bottom,1024-p.y)
  current.start=Math.min(current.start,p.time)
  current.end=Math.max(current.end,p.time)
  current.peak=Math.max(current.peak,p.pressure)
 },
 endStroke(){assert(down);down=false;ended++}
}
assert(track.play(write,Math.ceil(track.duration)))
assert(started===ended&&started===track.contacts&&!down)
const letters=ink.slice(0,4)
assert.deepEqual(letters.map(c=>c.strokes),[4,10,10,10])
// Verify temporal and spatial behaviour independently of static overlap.
const now=rhythm(score(3))
assert(now.duration>=12&&now.duration<18)
const matches=phrases.map(({glyph,lines},i)=>{
 const [cx,cy,scale]=placement[i]
 const src=manuscript[i].strokes
 const mid=k=>{const p=src.flat().map(a=>a[k]);return (Math.max(...p)+Math.min(...p))/2}
 const ox=mid(0),oy=mid(1)
 assert.equal(glyph,letters[i].name)
 assert.equal(lines.length,letters[i].strokes)
 assert(scale>3&&scale<5)
 const fresh=now.letters[i]
 assert.equal(fresh.text,glyph)
 assert(fresh.change<1.5&&fresh.pressure<.0065&&fresh.back===0)
 let knots=0
 for(const [s,{keys,chosen,seconds}] of lines.entries()){
  const stream=samples[marks[i].contacts+s],flow=fresh.passes[s]
  assert(Math.abs(flow.ms-1000*seconds)<.01)
  assert(flow.exit>flow.entry*1.15&&flow.peak<3.2)
  let cursor=0
  for(const [k,[index,w,du=0,dv=0]] of keys.entries()){
   assert(k===0||index>keys[k-1][0])
   assert(Math.hypot(du,dv)<=7.1&&w>0)
   const [u,v]=src[s][index]
   assert.deepEqual(chosen[k],[u+du,v+dv,w])
   const x=cx+(u+du-ox)*scale,y=cy+(v+dv-oy)*scale
   while(cursor<stream.length&&Math.hypot(x-stream[cursor][0],y-stream[cursor][1])>2.7)cursor++
   assert(cursor<stream.length,glyph+' missing guide in stroke '+(s+1))
   knots++
  }
 }
 return {glyph,scale,knots}
})
assert(matches.reduce((n,a)=>n+a.knots,0)<270)
console.log('Pen rhythm',now.duration,now.letters.map(v=>[v.text,v.change,v.back]))
// A single, finite charge carries through to each character's last stroke.
assert.deepEqual(breaks,[0,4,14,24])
// Every dip has a contact. Count additional refills per glyph directly
// from the brush stream, never infer them from a light-coloured stroke.
assert(breaks.every((at,i)=>at<marks[4].contacts&&(i===0||at>breaks[i-1])))
for(const [i,glyph] of letters.entries()){
 const dips=breaks.filter(n=>n>=marks[i].contacts&&n<marks[i+1].contacts)
 assert.equal(dips[0],marks[i].contacts,glyph.name+' missing initial charge')
 assert.equal(dips.length,glyph.lastLoad-glyph.load+1)
 glyph.renewals=dips.slice(1).map(n=>n-marks[i].contacts)
}
const span=a=>Math.max(...a)-Math.min(...a)
const head=span(letters.map(a=>a.top))
const spread=span(letters.map(a=>(a.top+a.bottom)/2))
const gaps=letters.slice(1).map((a,i)=>letters[i].left-a.right)
const gap=Math.min(...gaps)
const columns=[{line:verses[0],axis:spread,gaps}]
// Different brush diameters require different force for equal contact.
// Check peak compression in sheet cells using the brush exponent.
assert(letters.every((c,i)=>placement[i][3]*Math.pow(c.peak,.77)>34&&c.bottom-c.top>320&&c.right-c.left>258&&(i===0||c.start>letters[i-1].end)))
assert(head<64&&spread<35&&gap>32,JSON.stringify({head,spread,gap}))
const result={paintings:streams.slice(0,3),track:streams[3],load,started,ended,pointCount,matches,rhythm:now,head,spread,gap,columns,breaks,ink}
await mkdir('test-results/wide',{recursive:true})
await writeFile('test-results/wide/verses.json',JSON.stringify(result,null,2)+'\n')
console.log('Verses PASS',{started,ended,pointCount,head,spread,gap,load})
