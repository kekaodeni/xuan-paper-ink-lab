import {mkdir} from 'node:fs/promises'
import puppeteer from 'puppeteer-core'
import {serve} from './server.mjs'
export async function browserTest(test){
 await mkdir('test-results',{recursive:true})
 const server=await serve()
 let browser
 try{
  browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
   args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling'],protocolTimeout:300000})
  const page=await browser.newPage()
  page.on('pageerror',console.error)
  page.on('console',m=>console.log(m.text()))
  await page.goto('http://127.0.0.1:'+server.address().port+'/tests/empty.html')
  await page.evaluate(async()=>{
   window.canvas=document.querySelector('canvas')
   window.create=(await import('/engine/index.mjs')).createInkEngine
  })
  await test(page)
 }finally{await browser?.close();server.close()}
}
