import {browserTest} from '../tools/browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const dir='test-results/dry-layers'
await mkdir(dir,{recursive:true})
await browserTest(async page=>{
 const remote=process.env.PAGES_URL
 if(remote)await page.goto(new URL('engine/index.mjs',remote).href)
 const rows=[]
 for(const precision of ['fp16','fp32']){
  const {checks,images,centers,error}=await page.evaluate(async(precision)=>{
   const create=(await import(location.pathname.endsWith('/index.mjs')?'./index.mjs':'/engine/index.mjs')).createInkEngine
   const canvas=document.createElement('canvas')
   canvas.width=canvas.height=775
   const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false})
   const e=await create(canvas,{precision})
   const images={},checks=[],centers=[]
   const crop=document.createElement('canvas')
   crop.width=775;crop.height=224
   const ctx=crop.getContext('2d',{willReadFrequently:true})
   const oil='oil-soot',red='cinnabar'
   const orders=[[oil,red],[red,oil],[oil,red,oil],['indigo','ochre','pine-soot']]
   const brush={size:75,water:.46}
   const original=[]
   for(const [i,colors] of orders.entries()){
    for(const [j,color] of colors.entries()){
     e.setPigment(color)
     for(let k=0;k<=20;k++){
      const t=k/20-.5
      const p={x:128+i*256+(j===1?170:195)*t,y:810+[105,-120,0][j]*t,time:12*k,pressure:.81}
      if(k)e.moveStroke(p)
      else e.beginStroke(p,brush)
     }
     e.endStroke();e.advance(8);e.dry()
    }
    pixels()
    original.push(ctx.getImageData(i*194,0,i===3?193:194,224))
   }
   original.forEach((im,i)=>ctx.putImageData(im,i*194,0))
   images.original=crop.toDataURL()
   function pixels(){
    e.render()
    ctx.drawImage(canvas,0,-50)
    return ctx.getImageData(0,0,775,224).data
   }
   const initial=ctx.getImageData(0,0,775,224).data
   const ref=pixels()
   if(ref.some((v,i)=>v!==initial[i]))throw Error('later groups changed an earlier stroke')
   images.start=crop.toDataURL()
   const center=()=>[0,1,2,3].map(i=>Array.from(ctx.getImageData(97+i*194,112,1,1).data.slice(0,3)))
   centers.push(center())
   const zoom={zoom:8,center:[128,810]}
   function detail(){
    e.render(zoom)
    const data=new Uint8Array(192*192*4)
    gl.readPixels(290,290,192,192,gl.RGBA,gl.UNSIGNED_BYTE,data)
    return data
   }
   const fine=detail()
   function check(event){
    const p=pixels()
    let changed=0,max=0,zoomChanged=0
    for(let i=0;i<p.length;i+=4){
     const d=Math.max(Math.abs(p[i]-ref[i]),Math.abs(p[i+1]-ref[i+1]),Math.abs(p[i+2]-ref[i+2]))
     if(d)changed++
     max=Math.max(max,d)
    }
    const q=detail()
    for(let i=0;i<q.length;i+=4)if(q[i]!==fine[i]||q[i+1]!==fine[i+1]||q[i+2]!==fine[i+2])zoomChanged++
    checks.push({event,changed,max,zoomChanged})
   }
   for(const [name,n,color] of [['short',1,'ochre'],['long',12,oil]]){
    e.setPigment(color)
    e.beginStroke({x:112,y:220,time:0},brush);check(name+' down')
    for(let k=1;k<=n;k++){
     e.moveStroke({x:112+k*(n===1?4:55),y:220+k,time:k*15})
     e.step()
     check(name+' move '+k)
    }
    e.endStroke();check(name+' up')
    if(n===1){images.up=crop.toDataURL();centers.push(center())}
    e.dry();check(name+' dry')
   }
   e.setPigment(red);e.dropInk(400,320);check('drop')
   e.advance(24);check('flow')
   for(let view=0;view<5;view++)e.render({view})
   check('return')
   e.clear();pixels()
   if(center().some(c=>c[0]<180))throw Error('clear left a stain')
   e.dispose()
   return {checks,images,centers,error:gl.getError()}
  },precision)
  for(const [name,url] of Object.entries(images))await writeFile(dir+'/'+precision+'-'+name+'.png',Buffer.from(url.split(',')[1],'base64'))
  rows.push({precision,checks,centers,error})
  console.log(precision,checks.find(x=>x.changed||x.zoomChanged)??'stable',centers)
 }
 await writeFile(dir+'/results.json',JSON.stringify(rows,null,2)+'\n')
 for(const {checks,centers,error} of rows){
  assert.equal(error,0)
  assert(centers[0][0][0]>centers[0][1][0]+45,'opposite orders must remain distinct')
  assert(centers[0][2][0]<55&&centers[0][3][0]<160)
  assert(checks.every(c=>!c.changed&&!c.zoomChanged),'distant dry pixels changed')
 }
})
