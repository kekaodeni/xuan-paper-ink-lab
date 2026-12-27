// Check the actual DOM and the solver on the click itself, before a second
// input could mask a stale pause or the old button's colour transition.
import assert from 'node:assert/strict'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {browserTest} from '../tools/browser.mjs'
await mkdir('test-results/wide',{recursive:true})
const results=[],errors=[]
await browserTest(async page=>{
 const root=new URL('/',page.url()).href
 const api=(await readFile('engine/index.mjs','utf8')).replace(/return api\s*\}/,'return window.paperCheck=api}')
 await page.setRequestInterception(true)
 page.on('request',r=>r.url().endsWith('/engine/index.mjs')?
   r.respond({contentType:'application/javascript',body:api}):r.continue())
 page.on('pageerror',e=>errors.push(e.message))
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status())})
 await page.setViewport({width:1440,height:900})
 await page.goto(root+'?demo=4')
 await page.waitForSelector('#frame[aria-busy=false] canvas')
 await page.evaluate(()=>{
  const get=id=>document.getElementById(id)
  get('clear').addEventListener('click',()=>{
   const buttons=[...get('demos').querySelectorAll('button')]
   window.immediate={
    state:get('pause').dataset.state,label:get('pause').innerText.trim(),
    active:buttons.filter(b=>b.classList.contains('active')).length,
    colors:new Set(buttons.map(b=>getComputedStyle(b).color)).size,
    dots:buttons.filter(b=>getComputedStyle(b,'::after').content!=='none').length,
    demo:new URL(location.href).searchParams.get('demo'),title:get('poem').innerText,
    steps:parseInt(get('meter').textContent),dry:paperCheck.settled
   }
  })
 })
 const expected={state:'running',label:'暂停',active:0,colors:1,dots:0,demo:'0',title:'墨理',steps:0,dry:true}
 for(const [i,id] of [4,1,2,3,4].entries()){
  if(i)await page.click('#demos button:nth-of-type('+id+')')
  await page.waitForFunction(()=>document.querySelector('#demos .active')&&parseInt(document.querySelector('#meter').textContent)>116)
  if(i%2)await page.click('#pause')
  if(i===4)await page.click('#dry')
  await page.click('#clear')
  const immediate=await page.evaluate(()=>window.immediate)
  console.log(id,immediate)
  assert.deepEqual(immediate,expected)
  await page.waitForFunction(()=>parseInt(document.querySelector('#meter').textContent)>10)
  assert(await page.evaluate(()=>paperCheck.settled&&!document.querySelector('#demos .active')))
  const b=await page.$eval('canvas',el=>el.getBoundingClientRect().toJSON())
  await page.mouse.move(b.x+b.width*.3,b.y+b.height*.53)
  await page.mouse.down()
  await page.mouse.move(b.x+b.width*.63,b.y+b.height*.43,{steps:10})
  await page.mouse.up()
  const start=await page.evaluate(()=>parseInt(document.querySelector('#meter').textContent))
  await page.waitForFunction(t=>parseInt(document.querySelector('#meter').textContent)>t+10,{},start)
  const delta=await page.evaluate(t=>!paperCheck.settled&&parseInt(document.querySelector('#meter').textContent)-t,start)
  assert(delta>10)
  results.push({id,from:i===4?'dried':i%2?'paused':'playing',immediate,delta})
 }
 assert.deepEqual(errors,[])
 await writeFile('test-results/wide/clear.json',JSON.stringify({results,errors},null,2)+'\n')
 console.log('Clear PASS',results.length,results.map(s=>s.delta))
})
