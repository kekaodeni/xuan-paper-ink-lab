import {browserTest} from '../tools/browser.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir='test-results/'
await browserTest(async page=>{
 const errors=[],report=[]
 page.on('pageerror',e=>errors.push(e.message))
 const sleep=ms=>new Promise(done=>setTimeout(done,ms))
 await page.setViewport({width:1440,height:900})
 const url=new URL('/?paper=gold-flecked&pigment=cinnabar&view=2&demo=0&split=.54&zoom=8',process.env.STUDIO_URL||page.url())
 await page.goto(url.href)
 await page.waitForSelector('#frame[aria-busy=false]')
 await page.click('#again');await sleep(260);await page.click('#pause')
 async function inspect(){
  return page.evaluate(()=>{
   const r=s=>document.querySelector(s).getBoundingClientRect()
   const lab=document.querySelector('#lab')
   const visible=s=>{
    const b=r(s)
    return b.height>0&&b.top>=0&&b.bottom<=innerHeight&&document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest(s)!=null
   }
   return {width:innerWidth,scrollY,xOverflow:document.documentElement.scrollWidth-innerWidth,
    yOverflow:document.documentElement.scrollHeight-innerHeight,labOverflow:lab.scrollHeight-lab.clientHeight,
    top:r('canvas').top,bottom:r('#lab').bottom,footer:r('footer').top,
    split:visible('#split'),share:visible('#share'),steps:visible('#steps'),hint:document.querySelector('#hint').textContent}
  })
 }
 for(const width of [1440,430,600]){
  await page.keyboard.press('Escape')
  await page.setViewport({width,height:width===1440?900:844})
  await page.click('#labButton');await page.mouse.move(0,0);await sleep(200)
  const m=await inspect();report.push(m);console.log(m)
  {
   await page.evaluate(()=>document.activeElement.blur())
   await page.screenshot({path:dir+'lab-'+width+'.png'})
   if(width!==1440){
    await page.click('#labTabs button:last-child')
    const params=await inspect()
    assert(params.steps&&params.share&&!params.labOverflow&&!params.yOverflow)
    await page.mouse.move(0,0);await sleep(220)
    if(width===600)await page.screenshot({path:dir+'lab-params.png'})
    await page.click('#labTabs button:first-child')
   }
  }
 }
 for(const m of report){
  assert.equal(m.scrollY+m.xOverflow+m.yOverflow+m.labOverflow,0)
  assert(m.split&&m.share&&m.top>0&&m.bottom<=m.footer)
  if(m.width===1440)assert(m.steps)
  else assert(!/Shift|滚轮|空格/.test(m.hint))
 }
 await page.keyboard.press('Escape')
 const state=async running=>{
  const status=await page.evaluate(()=>{
   const b=document.querySelector('#pause')
   return [b.textContent.trim(),b.dataset.icon,document.querySelector('#meter').textContent.includes('运行中')]
  })
  assert.deepEqual(status,running?['暂停','pause',true]:['继续','play',false])
 }
 for(const action of ['#dry','#paperButton']){
  await page.click('#again');await sleep(200)
  assert(await page.$eval('#again',b=>getComputedStyle(b).backgroundColor==='rgba(0, 0, 0, 0)'&&b!==document.activeElement))
  await state(true)
  await page.click(action)
  if(action==='#paperButton')await page.click('[data-paper="half-sized"]')
  if(action==='#dry'){
   await state(false)
   await page.click('#pause')
  }
  await state(true)
  const count=()=>page.$eval('#meter',b=>parseInt(b.textContent))
  const t=await count()
  await sleep(180)
  assert(await count()>t)
  await page.click('#pause');await state(false)
  const held=await count();await sleep(120);assert.equal(await count(),held)
 }
 await page.click('#demos button:nth-of-type(2)')
 await page.click('canvas',{offset:{x:55,y:55}})
 assert(!/Shift|滚轮|空格/.test(await page.$eval('#hint',h=>h.textContent)))
 await page.setViewport({width:430,height:844})
 await page.addStyleTag({content:'html{scrollbar-gutter:stable}'})
 await page.click('#labButton')
 const gutter=await inspect()
 console.log({gutter})
 await page.evaluate(()=>window.scrollTo(100,0))
 assert.equal(await page.evaluate(()=>scrollX),0)
 assert(gutter.xOverflow<=0&&gutter.share&&gutter.split)
 assert.deepEqual(errors,[])
 await writeFile(dir+'layout.json',JSON.stringify(report,null,2))
})
