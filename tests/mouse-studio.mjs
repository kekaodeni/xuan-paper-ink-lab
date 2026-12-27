import {browserTest} from '../tools/browser.mjs'
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const groups=JSON.parse(await readFile('tests/mouse-traces.json','utf8'))
const dir='test-results/'
await browserTest(async page=>{
 const errors=[]
 page.on('pageerror',err=>errors.push(String(err)))
 await page.setViewport({width:1920,height:1252})
 const url=new URL('/?format=square&demo=0&paper=sized-alum&pigment=oil-soot',process.env.STUDIO_URL||page.url())
 await page.goto(url.href)
 const canvas=await page.waitForSelector('#frame[aria-busy=false] canvas',{visible:true})
 const b=await canvas.boundingBox()
 const cdp=await page.createCDPSession()
 await page.evaluate(()=>{
  window.mouseTest={moves:0,up:0,down:0,untrusted:0}
  for(const [event,key] of [['pointerdown','down'],['pointermove','moves'],['pointerup','up']]){
   document.querySelector('canvas').addEventListener(event,e=>{
    if(e.pointerType!=='mouse'||!e.isTrusted)mouseTest.untrusted++
    mouseTest[key]++
   })
  }
 })
 const shots=[]
 for(let j=0;j<4;j++){
  await page.click('#clear')
  const t0=Date.now()/1000-groups[j][0][0]/60
  for(const [frame,...pts] of groups[j]){
   for(let i=0;i<pts.length;i+=2){
    const timestamp=t0+(frame+i/2)/60
    await new Promise(done=>setTimeout(done,Math.max(0,timestamp*1000-Date.now())))
    if(i&&pts[i]===pts[i-2]&&pts[i+1]===pts[i-1])continue
    const x=b.x+pts[i]*b.width/992,y=b.y+pts[i+1]*b.height/992
    await cdp.send('Input.dispatchMouseEvent',{type:i?'mouseMoved':'mousePressed',timestamp,
     x,y,buttons:1,button:'left',pointerType:'mouse',clickCount:1})
   }
   await cdp.send('Input.dispatchMouseEvent',{type:'mouseReleased',timestamp:t0+(frame+pts.length/2)/60,
    x:b.x+pts.at(-2)*b.width/992,y:b.y+pts.at(-1)*b.height/992,buttons:0,button:'left',clickCount:1})
  }
  await new Promise(done=>setTimeout(done,500))
  shots.push(Buffer.from(await canvas.screenshot()).toString('base64'))
 }
 const panel=await page.evaluate(async shots=>{
  const a=document.createElement('canvas');a.width=1800;a.height=1420
  const c=a.getContext('2d')
  c.fillStyle='#172826';c.fillRect(0,0,a.width,a.height)
  c.fillStyle='#faf1de';c.font='36px SimSun'
  c.fillText('墨理     /     明矾熟宣  ·  油烟墨    /    浏览器鼠标轨迹复测',40,59)
  for(const [k,src] of shots.entries()){
   const im=new Image();im.src='data:image/png;base64,'+src;await im.decode()
   const u=im.width/1000
   c.drawImage(im,50*u,75*u,900*u,670*u,40+870*(k%2),93+660*Math.floor(k/2),850,633)
  }
  return a.toDataURL()
 },shots)
 await writeFile(dir+'mouse-studio.png',Buffer.from(panel.split(',')[1],'base64'))
 const stats=await page.evaluate(()=>({...mouseTest}))
 assert.equal(stats.down,groups.slice(0,4).flat().length)
 assert.equal(stats.down,stats.up);assert.equal(stats.untrusted,0)
 console.log(stats)
 // Ordinary browser mouse drag, held still, then released off the endpoint.
 await page.click('#clear')
 await page.mouse.move(b.x+135,b.y+270)
 await cdp.send('Input.dispatchMouseEvent',{type:'mousePressed',x:b.x+135,y:b.y+270,buttons:1,button:'left',clickCount:1})
 for(let i=1;i<=32;i++)await cdp.send('Input.dispatchMouseEvent',{type:'mouseMoved',x:b.x+135+555*i/32,y:b.y+270,buttons:1,button:'left'})
 await page.keyboard.press('Shift')
 await new Promise(done=>setTimeout(done,160))
 const before=await canvas.screenshot()
 await cdp.send('Input.dispatchMouseEvent',{type:'mouseReleased',x:b.x+648,y:b.y+216,buttons:0,button:'left'})
 await new Promise(done=>setTimeout(done,60))
 const after=await canvas.screenshot()
 const check=await page.evaluate(async pair=>{
  const [a,b]=await Promise.all(pair.map(async s=>{
   const im=new Image();im.src='data:image/png;base64,'+s;await im.decode()
   const canvas=document.createElement('canvas');canvas.width=200;canvas.height=180
   const c=canvas.getContext('2d');c.drawImage(im,-554,-168)
   return c.getImageData(0,0,200,180).data
  }))
  let add=0,air=0,ink=0
  for(let i=0;i<b.length;i+=4){
   if(b[i]<140)ink++
   if(a[i]>195&&b[i]<140)add++
   if(b[i]<140&&Math.floor(i/800)<62)air++
  }
  return {add,air,ink}
 },[before,after].map(s=>Buffer.from(s).toString('base64')))
 console.log(check,errors)
 assert(check.ink>100&&check.air===0&&check.add<15)
 // Three speed rows in the actual studio, five gesture families.
 await page.click('#clear')
 const t=Date.now()/1000
 let clock=t
 for(const [row,duration] of [480,206,96].entries()){
  for(const [col,curve] of [
   u=>[33+170*u,130],u=>[295,67+175*u],
   u=>[531-121*u*u,55+185*u],
   u=>u<.72?[716,54+245*u]:[716-332*(u-.72),230-224*(u-.72)],
   u=>[844+48*u,110+61*u]
  ].entries()){
   const count=col===4?10:24
   const dt=duration*(col===4?.48:1)/1000
   for(let i=0;i<=count+1;i++){
    const u=Math.min(i/count,1),[x,y]=curve(u)
    const timestamp=clock+u*dt
    await new Promise(done=>setTimeout(done,Math.max(0,timestamp*1000-Date.now())))
    await cdp.send('Input.dispatchMouseEvent',{type:i===0?'mousePressed':i>count?'mouseReleased':'mouseMoved',
     x:b.x+x*b.width/992,y:b.y+(y+row*322)*b.height/992,buttons:i>count?0:1,
     button:'left',pointerType:'mouse',clickCount:1,timestamp})
   }
   clock+=dt+.09
  }
 }
 await new Promise(done=>setTimeout(done,350))
 await canvas.screenshot({path:dir+'mouse-studio-speed.png'})
 const speedEvents=await page.evaluate(()=>({...mouseTest}))
 assert.equal(speedEvents.up,stats.up+16)
 assert.equal(speedEvents.up,speedEvents.down)
 // Replay measured timing through the studio's coalesced mouse path.
 const traces=JSON.parse(await readFile('tests/slow-traces.json','utf8'))
 await page.click('#clear')
 for(const [row,[,...points]] of traces.slice(0,4).entries()){
  const start=Date.now()/1000+.03
  const n=points.length/2
  for(let j=0;j<=n;j++){
   const i=2*Math.min(j,n-1)
   if(j&&j<n&&points[i]===points[i-2]&&points[i+1]===points[i-1])continue
   const timestamp=start+j/60
   await new Promise(done=>setTimeout(done,Math.max(0,timestamp*1000-Date.now())))
   await cdp.send('Input.dispatchMouseEvent',{
    type:!j?'mousePressed':j===n?'mouseReleased':'mouseMoved',
    x:b.x+points[i]*b.width/992,
    y:b.y+(points[i+1]-points[1]+160+row*208)*b.height/992,
    buttons:j===n?0:1,button:'left',pointerType:'mouse',timestamp,clickCount:1})
  }
 }
 await page.mouse.move(b.x-10,b.y)
 await new Promise(done=>setTimeout(done,400))
 await canvas.screenshot({path:dir+'slow-studio.png'})
 const slowEvents=await page.evaluate(()=>({...mouseTest}))
 assert.equal(slowEvents.down,speedEvents.down+4)
 assert.equal(slowEvents.up,slowEvents.down)
 assert.equal(slowEvents.untrusted,0)
 assert.deepEqual(errors,[])
 await writeFile(dir+'mouse-studio.json',JSON.stringify({stats,check,speedEvents,slowEvents,errors},null,2))
})
