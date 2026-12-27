import {createInkEngine,papers,pigments} from '../engine/index.mjs'
import {score,sheets,catalogue,grain} from './repertoire.mjs'
import {viewport} from './viewport.mjs'
import {icon} from './icons.mjs'
import {orientation,zoomAt} from './input.mjs'
import {friction} from './friction.mjs'
import {ambience} from './ambience.mjs'
let ctx
const context=()=>ctx??=new AudioContext()
const sound=friction(context),music=ambience(context)
const $=id=>document.getElementById(id),canvas=document.querySelector('canvas')
const label=(id,value)=>$(id).querySelector('span').textContent=value
const compact=matchMedia('(max-width:850px),(max-height:670px)')
const narrow=()=>compact.matches
const tabs=[...$('labTabs').children]
function labPage(params){
 $('lab').classList.toggle('params',params)
 tabs.forEach((b,i)=>b.setAttribute('aria-pressed',i===Number(params)))
 $('lab').scrollTop=0
}
tabs.forEach((b,i)=>b.onclick=()=>labPage(i===1))
let timer
function toast(text){
 $('toast').textContent=text
 clearTimeout(timer)
 if(text)timer=setTimeout(()=>$('toast').textContent='',2400)
}
const url=new URL(location.href),query=url.searchParams
const square=query.get('format')==='square'
const sheet=viewport(square),{w:W,h:H,middle}=sheet
const {titles,labels,captions}=catalogue(square)
$('save').title=`导出 ${2*W} × ${2*H} PNG`
let paper=Object.hasOwn(papers,query.get('paper'))?query.get('paper'):'raw-xuan'
let pigment=query.get('pigment')==='water'||Object.hasOwn(pigments,query.get('pigment'))?query.get('pigment'):'pine-soot'
let view=[1,2,3,4].includes(+query.get('view'))?+query.get('view'):0
for(const [k,p] of Object.entries(papers)){
 const button=document.createElement('button')
 button.dataset.paper=k;button.textContent=p.name
 $('papers').append(button)
}
for(const [i,[k,p]] of Object.entries({...pigments,water:{name:'清水'}}).entries()){
 const button=document.createElement('button')
 button.dataset.ink=k;button.textContent=p.name;button.title=p.name
 button.style.setProperty('--tone',['#303948','#151414','#28527a','#a4522c','#c22920','#eaf6fa'][i])
 button.onclick=()=>{
  takeover();pigment=k;e.dip()
  query.set('pigment',k);history.replaceState(null,'',url);sync()
 }
 $('inks').append(button)
 $('tip').add(new Option('锋 · '+p.name,k))
}
let panel='',pan=false,art='',lastDemo=-1
function open(name){
 panel=name
 document.querySelectorAll('aside').forEach(a=>a.hidden=a.id!==name)
 document.querySelectorAll('[data-panel]').forEach(b=>b.setAttribute('aria-expanded',b.dataset.panel===name))
 if(name)$(name).scrollTop=0
 if(name==='lab')labPage(false)
}
document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>{
 open(panel===b.dataset.panel&&b.id!=='waterButton'?'':b.dataset.panel)
 if(b.id==='waterButton')$('water').focus()
})
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>open(''))
let center=middle,zoom=1,split=0,playing=false,steps=0,last=0,drag=null,dirty=true
const e=await createInkEngine(canvas,{paper,gridWidth:W,precision:query.get('precision')==='fp32'?'fp32':'fp16'}).catch(err=>{
 $('loading').textContent='无法启动 WebGL 2，请开启硬件加速后刷新。'
 throw err
})
// Presets alter contact geometry and moisture only. Neither pigment nor
// stroke history, wet state or the remaining reservoir is discarded.
const recipes={center:[48,.41,1,0],flank:[92,.69,.35,-47],dry:[68,.15,1.05,21],line:[7,.36,.8,0]}
const properties=['size','water','load','tilt']
const techniques=[...document.querySelectorAll('[data-stroke]')]
for(const b of techniques)b.onclick=()=>{
 if(demo)takeover()
 properties.forEach((id,i)=>$(id).value=recipes[b.dataset.stroke][i])
 sync()
}
let demo=null,elapsed=0,space=false
const demos=[...$('demos').querySelectorAll('button')]
function stopDemo(completed=false){
 if(!demo)return
 e.endStroke()
 if(completed!==true||demo.id<2||square&&demo.id===3)sound.stop()
 if(!square&&demo.id>=2)e.dip()
 demo=null
 sync()
}
function start(id,material=sheets[id]){
 stopDemo()
 paper=material
 e.setPaper(paper,paper==='hemp-bark'?grain[1]:0)
 prepareFoil()
 art=titles[id];lastDemo=id
 demo={...score(id,square),id}
 zoom=demo.zoom;center=middle;elapsed=steps=0
 open('');setPan(false)
 play(true)
}
demos.forEach((button,i)=>{
 button.title=captions[i]
 button.textContent=labels[i]
 button.onclick=()=>{start(i);link(i+1)}
})
function link(id=lastDemo+1){
 for(const [key,value] of Object.entries({paper,pigment,view,demo:id}))query.set(key,value)
 history.replaceState(null,'',url)
}
function setPan(on){
 pan=on;$('pan').setAttribute('aria-pressed',on)
 canvas.style.cursor=on?'grab':'crosshair'
}
function takeover(){
 stopDemo()
 art='';lastDemo=-1
 if(query.get('demo')!=='0')link()
 sync()
}
function syncPlayback(){
 label('pause',playing?'暂停':'继续')
 icon($('pause'),playing?'pause':'play')
 $('pause').dataset.state=playing?'running':'paused'
 updateMeter()
}
function updateMeter(){
 $('meter').textContent=steps+' STEPS   /   '+(playing?'运行中':'已暂停')+($('supply').value==='finite'?' · 墨 '+Math.round(e.reservoir.belly*100)+'%　水 '+Math.round(e.reservoir.water*100)+'%':'')
}
function sync(){
 demos.forEach((b,i)=>b.classList.toggle('active',demo?.id===i))
 $('poem').textContent=art?art.split(' · ')[1]:'墨理'
 $('subtitle').textContent=art?art.split(' · ')[0]+' · '+papers[paper].name:papers[paper].name+' · '+(pigments[pigment]?.name??'清水')
 $('belly').textContent='腹 · '+(pigments[pigment]?.name??'清水')
 label('paperButton',papers[paper].name.replace(/安徽|明矾|古法/,''))
 label('brushButton','调笔 '+$('size').value)
 label('waterButton',Math.round($('water').value*100)+'%')
 $('hint').textContent=demo?art+'　·　落笔即可接管':narrow()?'单指书写　·　双指缩放平移':'拖动挥毫　 ·　 Shift 清水　 ·　 滚轮缩放　 ·　 空格平移'
 $('rule').setAttribute('aria-valuenow',Math.round(split*100))
 $('split').value=split*100
 $('lean').textContent=$('tilt').value+'°'
 $('diam').textContent=$('size').value+' 格'
 for(const b of techniques)b.setAttribute('aria-pressed',properties.every((id,i)=>+$(id).value===recipes[b.dataset.stroke][i]))
 $('wet').textContent=Math.round(100*$('water').value)+'%'
 $('dip').disabled=$('supply').value==='continuous'
 center=sheet.constrain(center,zoom)
 $('z').textContent=zoom.toFixed(2)+'×'
 $('zoom').value=zoom
 $('n').textContent=e.substeps
 $('scale').textContent=zoom.toFixed(2)+'×　↺'
 $('compare').hidden=!view
 $('compare').style.display=view?'block':'none'
 $('percent').textContent=Math.round(split*100)+'%'
 $('rule').style.cssText='display:'+(view&&split&&split<1?'grid':'none')+';left:'+100*split+'%'
 syncPlayback()
 document.querySelectorAll('[data-paper]').forEach(b=>b.classList.toggle('active',b.dataset.paper===paper))
 document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',+b.dataset.view===view))
 document.querySelectorAll('[data-ink]').forEach(b=>b.classList.toggle('active',b.dataset.ink===pigment))
 $('strength').textContent=(+$('load').value).toFixed(2)
 $('caption').textContent=[demo?titles[demo.id]+'　·　落笔即可接管':'拖动挥毫，慢按快提。选择笔尖颜色可双色蘸墨，换纸将清空画面。','浅金色显示纤维，蓝绿表示水分，深色显示颜料。','箭头表示局部流速与方向，暖色标出快速流动的湿润前沿。','红色为液膜，绿色为纸内水分，蓝色为固着颜料。','青色表示纸内水分，红色表示颜料总质量，亮色表示两者重合。'][view]
 dirty=true
}
function resize(){
 const [w,h]=sheet.backing(canvas.getBoundingClientRect().width,devicePixelRatio)
 if(canvas.width!==w||canvas.height!==h){
  canvas.width=w;canvas.height=h
  // ResizeObserver fires after animation callbacks, just before paint.
  if($('frame').getAttribute('aria-busy')==='false')e.render({view,zoom,center,split})
 }
 dirty=true
}
function play(on){
 playing=on
 if(!on)sound.stop()
 last=on?performance.now():0
 sync()
}
function drop(x,y,r,water=false){
 if(water||pigment==='water')e.dropWater(x,y,r)
 else{e.setPigment(pigment);e.dropInk(x,y,r,+$('load').value)}
}
for(const id of ['size','water','load','supply','tip','tilt'])$(id).oninput=()=>{
 if(demo)takeover()
 if(['tip','supply'].includes(id))e.dip()
 sync()
}
$('dip').onclick=()=>{if(demo)takeover();e.dip();sync();toast('已蘸墨')}
function reset({material,resume=true}={}){
 // Neither a queued touch nor a paused demo may survive a fresh sheet.
 drag=pinch=null;touches.clear()
 sound.stop();toast('')
 takeover()
 if(material){
  paper=material
  e.setPaper(paper) // setPaper also clears the solver and pending brush.
  prepareFoil();link();open('')
 }else e.clear()
 e.dip();elapsed=steps=0;zoom=1;center=middle;setPan(false)
 play(resume)
}
function choose(i){
 view=i;link();sync()
}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>choose(+b.dataset.view))
document.querySelectorAll('[data-paper]').forEach(b=>b.onclick=()=>reset({material:b.dataset.paper}))
$('zoom').oninput=ev=>{if(demo)demo.manual=true;zoom=+ev.target.value;sync()}
$('split').oninput=ev=>{split=ev.target.value/100;sync()}
$('pause').onclick=()=>play(!playing)
$('again').onclick=ev=>{
 if(ev.detail)ev.currentTarget.blur()
 takeover();drop(...center,30);play(true)
}
$('dry').onclick=()=>{
 if(demo)takeover()
 e.dry();play(false);toast('已吹干 · 墨色固着')
}
$('clear').onclick=()=>reset()
$('scale').onclick=$('home').onclick=()=>{if(demo)demo.manual=true;center=middle;zoom=1;setPan(false);sync()}
addEventListener('keydown',ev=>{
 if(ev.key==='Escape'){open('');setPan(false)}
 if(ev.code==='Space'&&!['BUTTON','SELECT','INPUT'].includes(ev.target.tagName)){space=true;ev.preventDefault()}
 if(ev.ctrlKey||ev.metaKey||ev.altKey)return
 if(!demo&&!drag&&['BracketLeft','BracketRight'].includes(ev.code)&&!ev.target.matches('select,textarea')){
  ev.preventDefault()
  const k=ev.code==='BracketLeft'?-1:1
  $('size').value=+$('size').value+k*Math.max(1,Math.round(+$('size').value*.09));sync()
 }
 if(['1','2','3','4','5'].includes(ev.key)){choose(+ev.key-1);if(view&&panel!=='lab')open('lab')}
})
function point(ev){
 const box=canvas.getBoundingClientRect()
 return [(ev.clientX-box.left)/box.width-.5,.5-(ev.clientY-box.top)/box.height]
}
canvas.addEventListener('wheel',ev=>{
 ev.preventDefault()
 if(drag||pinch)return
 if(demo)demo.manual=true
 const next=zoomAt(zoom,center,point(ev),ev,W)
 zoom=next.zoom;center=next.center
 sync()
},{passive:false})
addEventListener('keyup',ev=>{if(ev.code==='Space')space=false})
addEventListener('blur',()=>{space=false;finish();touches.clear();pinch=null})
function stylus(ev){
 const p=point(ev)
 const [x,y]=sheet.at(center,p,zoom)
 const q={x,y,time:ev.timeStamp}
 return {...q,...orientation(q,ev,drag,+$('tilt').value,+$('size').value)}
}
// Wait for movement or lift on a finger, never on a pen or mouse. This
// keeps the first finger of a two-finger camera gesture from stamping ink.
const touches=new Map()
let pinch=null
function fingers(){
 const [a,b]=touches.values()
 const p=point(a),q=point(b)
 return {mid:p.map((u,i)=>(u+q[i])/2),span:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))}
}
canvas.onpointerdown=ev=>{
 if(ev.pointerType==='touch'){
  if(drag&&!touches.has(drag.id)||touches.size>=2)return
  touches.set(ev.pointerId,ev)
  if(touches.size===2){
   ev.preventDefault()
   canvas.setPointerCapture(ev.pointerId)
   finish()
   const {mid,span}=fingers()
   pinch={anchor:sheet.at(center,mid,zoom),span,zoom}
   if(demo)demo.manual=true
   return
  }
 }
 if(!ev.isPrimary||drag||pinch||![0,1].includes(ev.button))return
 ev.preventDefault()
 if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
 window.getSelection()?.removeAllRanges()
 canvas.setPointerCapture(ev.pointerId)
 drag={id:ev.pointerId,p:point(ev),center,pan:pan||space||ev.button===1||ev.altKey}
 if(drag.pan){if(demo)demo.manual=true;return}
 if(ev.pointerType==='touch'){drag.pending=ev;return}
 writeStart(ev)
}
function writeStart(ev){
 drag.pending=null
 takeover()
 const p=stylus(ev)
 drag.wet=ev.shiftKey||pigment==='water'?1:+$('water').value
 rub(p,drag.wet)
 e.beginStroke(p,{size:+$('size').value,water:ev.shiftKey?1:+$('water').value,
  load:+$('load').value,belly:ev.shiftKey?'water':pigment,tip:ev.shiftKey?null:$('tip').value||null,
  supply:$('supply').value})
 play(true)
}
canvas.onpointermove=ev=>{
 if(touches.has(ev.pointerId)){
  touches.set(ev.pointerId,ev)
  if(pinch){
   if(touches.size<2)return
   const {mid,span}=fingers()
   zoom=Math.max(1,Math.min(8,pinch.zoom*span/pinch.span))
   center=sheet.pan(pinch.anchor,[0,0],mid,zoom)
   sync()
   return
  }
 }
 if(drag?.id!==ev.pointerId)return
 if(drag.pending){
  if(Math.hypot(ev.clientX-drag.pending.clientX,ev.clientY-drag.pending.clientY)<1.25)return
  writeStart(drag.pending)
 }
 if(drag.pan){
  center=sheet.pan(drag.center,drag.p,point(ev),zoom);sync()
 }else{
  const batch=ev.getCoalescedEvents?.()
  const packets=batch?.length?batch:[ev]
  for(const p of packets)if(p.buttons&1){const q=stylus(p);e.moveStroke(q);rub(q,drag.wet)}
  dirty=true
 }
}
function finish(ev){
 if(ev&&touches.delete(ev.pointerId)&&!touches.size)pinch=null
 if(!drag||ev&&drag.id!==ev.pointerId)return
 if(drag.pending&&ev?.type==='pointerup')writeStart(drag.pending)
 if(!drag.pan&&!drag.pending){
  // The release position may already be on the return trip through air.
  e.endStroke();sound.stop();dirty=true
 }
 drag=null
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=finish
function animate(t){
 const dt=playing&&last?Math.max(0,Math.min(.1,(t-last)/1000)):0
 const moving=!!demo||!e.settled
 let ticks=0
 if(demo){
  elapsed+=dt*60
  while(elapsed>=1&&demo){
   demo.frame=(demo.frame??0)+1
   const seconds=(demo.frame-1)/60
   if(demo.id===2&&!demo.manual){
    const camera=demo.camera(seconds)
    if(zoom!==camera.zoom||center[0]!==camera.center[0]||center[1]!==camera.center[1]){
     zoom=camera.zoom;center=camera.center;sync()
    }
   }
   const done=demo.play(e,seconds,hear)
   ticks+=e.step()
   elapsed--
   if(done){stopDemo(true);if(query.get('demo')!=='0')link(lastDemo+1)}
  }
 }else if(dt)ticks=e.step(dt)
 steps+=ticks
 last=t
 // The fixed-step clock still runs on a dry sheet. Only invalidate the
 // canvas on input or if the solver was active at the start of this frame.
 if(!dirty&&ticks&&!moving&&e.settled){if(steps%12<ticks)updateMeter()}
 else if(dirty||ticks){
  e.render({view,zoom,center,split})
  if(canvas.style.visibility==='hidden'){
   canvas.style.visibility=''
   $('frame').setAttribute('aria-busy','false')
  }
  updateMeter()
  $('stock').textContent=$('supply').value==='finite'?'余墨 '+Math.round(e.reservoir.belly*100)+'%　余水 '+Math.round(e.reservoir.water*100)+'%':''
  dirty=false
 }
 requestAnimationFrame(animate)
}
compact.addEventListener('change',sync)
new ResizeObserver(resize).observe(canvas)
resize()
// Compile the wet passes and wait for their first use before starting the clock.
e.dropInk(...middle,3)
e.advance()
e.render({view,zoom})
e.read(2,'water',[...middle,1,1])
let audioOn=false,demoWet=0,demoFinite=false,demoContact=1,leafMask
// The studio uses a fixed paper seed. Cache its hydrophobic mask once,
// never perform a GPU readback per pointer sample.
function prepareFoil(){
 if(!audioOn||paper!=='gold-flecked'||leafMask)return
 const grid=e.read(0,'paper')
 leafMask=new Uint8Array(W*H)
 for(let i=0;i<leafMask.length;i++)leafMask[i]=+(grid[4*i+3]>=.9999)
}
$('music').onclick=async()=>{
 const b=$('music'),on=b.getAttribute('aria-pressed')!=='true'
 b.disabled=true
 try{
  await music.enable(on)
  b.setAttribute('aria-pressed',on)
  toast(on?'留白雅乐已开启':'留白雅乐已关闭')
 }catch{toast('浏览器暂时无法播放雅乐')}
 finally{b.disabled=false}
}
$('sound').onclick=async()=>{
 const b=$('sound');b.disabled=true
 try{
  await sound.enable(!audioOn)
  audioOn=!audioOn
  prepareFoil()
  b.setAttribute('aria-pressed',audioOn)
  icon(b,audioOn?'sound':'mute')
  toast(audioOn?'笔纸音效已开启':'笔纸音效已关闭')
 }catch{toast('浏览器暂时无法播放音效')}
 finally{b.disabled=false}
}
function resistance(x,y,dx,dy){return e.paperDrag(x,y,dx,dy)/papers[paper].grip}
function rub(p,wet){
 if(!audioOn)return
 let foil=0
 if(paper==='gold-flecked'&&leafMask){
  const x=Math.floor(p.x),y=Math.floor(p.y)
  for(let i=-4;i<=4;i+=2)for(let j=-4;j<=4;j+=2){
   if(x+i>=0&&x+i<W&&y+j>=0&&y+j<H)foil+=leafMask[(y+j)*W+x+i]
  }
  foil=Math.min(1,foil/7)
 }
 // A finite score changes stock inside a stroke, exactly like freehand.
 const supply=(demo?demoFinite:$('supply').value==='finite')?e.reservoir.water:1
 music.duck()
 sound.move(p,wet*supply,paper,foil,demo?demoContact:1,resistance)
}
function hear(p,settings,end,stamp){
 if(stamp){if(audioOn){music.duck();sound.press()}return}
 if(settings){
  demoWet=settings.water
  demoFinite=settings.supply==='finite'
  // Thin dry leaves touch fewer fibres than a full belly stroke.
  demoContact=Math.min(1.1,Math.max(.52,Math.sqrt(settings.size/48)))
 }
 rub(p,demoWet)
 if(end)sound.stop()
}
$('micro').onclick=()=>{if(demo)demo.manual=true;zoom=8;sync()}
$('pan').onclick=()=>setPan(!pan)
const rule=$('rule')
rule.onpointerdown=ev=>{ev.preventDefault();rule.setPointerCapture(ev.pointerId)}
rule.onpointermove=ev=>{
 if(rule.hasPointerCapture(ev.pointerId)){
  split=Math.min(.99,Math.max(.01,point(ev)[0]+.5));sync()
 }
}
rule.onkeydown=ev=>{
 if(['ArrowLeft','ArrowRight'].includes(ev.key)){
  ev.preventDefault();split=Math.min(.99,Math.max(.01,split+(ev.key==='ArrowLeft'?-.01:.01)));sync()
 }
}
const params=['capillary','evaporation','resistance','weight']
function tune(){
 const values={}
 for(const id of params){
  values[id]=+$(id).value
  $(id).previousElementSibling.textContent=values[id].toFixed(2)+(id==='capillary'?'':'×')
 }
 e.setPhysics(values)
 e.substeps=+$('steps').value
 sync()
}
for(const id of [...params,'steps']){
 if(query.has(id)&&Number.isFinite(+query.get(id)))$(id).value=query.get(id)
 $(id).oninput=tune
}
$('defaults').onclick=()=>{
 for(const id of [...params,'steps'])$(id).value=$(id).defaultValue
 tune()
}
$('share').onclick=async()=>{
 const share=new URL(url)
 const state={paper,pigment,view,demo:lastDemo+1,split,zoom,x:center[0],y:center[1]}
 for(const id of brushSettings)state[id]=$(id).value
 for(const id of [...params,'steps'])state[id]=$(id).value
 for(const [key,v] of Object.entries(state))share.searchParams.set(key,v)
 try{await navigator.clipboard.writeText(share.href);toast('已复制实验设置 · 不含手绘笔迹')}
 catch{prompt('复制实验设置链接（不含手绘笔迹）',share.href)}
}
$('save').onclick=()=>{
 const {width,height}=canvas
 try{
  canvas.width=2*W;canvas.height=2*H
  e.render({view:0,zoom:1})
  canvas.toBlob(blob=>{
   if(!blob){toast('导出失败，请重试');return}
   const a=document.createElement('a')
   a.download='墨理-'+papers[paper].name+'.png'
   a.href=URL.createObjectURL(blob);a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),30000)
   toast(`已生成 ${2*W} × ${2*H} PNG`)
  })
 }catch{toast('导出失败，请重试')}
 finally{canvas.width=width;canvas.height=height;e.render({view,zoom,center,split})}
}
const brushSettings=['size','water','load','tilt','tip','supply']
for(const id of brushSettings){
 const input=$(id),value=query.get(id)
 if(value===null)continue
 if(input.type==='range'?Number.isFinite(+value):Array.from(input.options).some(o=>o.value===value))input.value=value
}
const choice=Number(query.get('demo')??(query.has('paper')||query.has('view')?0:1))
const chosenPaper=query.has('paper')?paper:undefined
if([1,2,3,4].includes(choice)){
 const id=choice===1&&chosenPaper&&sheets.slice(0,3).includes(paper)?sheets.indexOf(paper):choice-1
 start(id,chosenPaper)
}else reset({resume:false})
if(query.has('zoom')){
 $('zoom').value=query.get('zoom');zoom=+$('zoom').value
 if(demo)demo.manual=true
}
if(['x','y'].every(k=>query.has(k)&&Number.isFinite(+query.get(k))))center=['x','y'].map(k=>+query.get(k))
split=Math.max(0,Math.min(1,+query.get('split')||0))
open(view?'lab':'')
tune()
requestAnimationFrame(animate)
