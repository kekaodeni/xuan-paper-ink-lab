import {browserTest} from '../tools/browser.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
await browserTest(async page=>{
 const errors=[],rows=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(new URL('/?demo=0',page.url()).href)
 await page.waitForSelector('#frame[aria-busy=false]')
 for(const width of [320,360,390,430,600,851,960,1101,1171,1440]){
  await page.setViewport({width,height:900})
  const row=await page.evaluate(()=>{
   const rect=q=>document.querySelector(q).getBoundingClientRect()
   const a=rect('.actions'),b=rect('.brand'),d=rect('#demos')
   return {width:innerWidth,overflow:document.body.scrollWidth-innerWidth,brandGap:a.x-b.right,
    demosGap:d.bottom<=a.y||d.y>=a.bottom?null:a.x-d.right,right:innerWidth-a.right}
  })
  rows.push(row)
 }
 console.table(rows)
 const state=()=>page.evaluate(()=>['music','sound'].map(id=>document.getElementById(id).getAttribute('aria-pressed')==='true'))
 assert.deepEqual(await state(),[false,false])
 for(const [id,m,s] of [['music',true,false],['sound',true,true],['sound',true,false],['music',false,false],['sound',false,true],['music',true,true],['music',false,true],['sound',false,false]]){
  await page.click('#'+id)
  await page.waitForSelector('#'+id+':enabled')
  assert.deepEqual(await state(),[m,s])
 }
 assert.deepEqual(errors,[])
 await writeFile('test-results/music.json',JSON.stringify({rows,errors,transitions:8},null,2))
 for(const row of rows)assert(row.brandGap>=0&&row.overflow===0&&row.right>=0&&(row.demosGap??0)>=0)
})
