// npm run showcase [-- matrix | microscope]
// Each plate uses the engine's square reference domain. At 8x the short
// dimension covers exactly 128 simulation cells. The two microscope views
// sample the same state before any subsequent physics step.
import {mkdir,writeFile} from 'node:fs/promises'
import {browserTest} from './browser.mjs'

const plates=['matrix','microscope']
const requested=process.argv.slice(2).map(s=>s.replace(/^--/,''))
if(requested.some(name=>!plates.includes(name)))throw Error('Choose matrix or microscope')
const out='docs/showcase/'
await mkdir(out,{recursive:true})
await browserTest(async page=>{
 await page.exposeFunction('savePlate',async(name,data)=>{
  if(!plates.includes(name)||!data.startsWith('data:image/png;base64,'))throw Error('Unexpected plate')
  const bytes=Buffer.from(data.split(',')[1],'base64')
  await writeFile(out+name+'.png',bytes)
  console.log(name,bytes.readUInt32BE(16),bytes.readUInt32BE(20),bytes.length,'bytes')
 })
 await page.evaluate(async names=>{
  const {papers,pigments,createInkEngine}=await import('/engine/index.mjs')
  const seed=1701,radius=30,center=[476,512],ticksPerSecond=60
  const inks=['Pine soot','Oil soot','Indigo','Ochre','Cinnabar']
  const stock=['Raw Xuan','Half-sized','Alum-sized','Hemp bark','Gold-flecked']
  const ivory='#f8f2df',muted='#c1cbbd',vermilion='#de694d'
  const kai='KaiTi, STKaiti, "Noto Serif CJK SC", serif'
  const roman='Georgia, "Times New Roman", serif'
  const mono='Consolas, "Liberation Mono", monospace'
  const width=2368,margin=64
  const pause=ms=>new Promise(done=>setTimeout(done,ms))
  const surface=document.createElement('canvas')
  const e=await createInkEngine(surface,{seed,gridWidth:1024,substeps:3,
   paper:names.includes('matrix')?'raw-xuan':'gold-flecked'})
  const gl=surface.getContext('webgl2')
  function check(){
   if(gl.isContextLost()||gl.getError())throw Error('WebGL failure during capture')
  }
  async function expose(ink,seconds){
   e.clear()
   e.setPigment(ink)
   e.dropInk(...center,radius,1,1)
   // Separate exposures preserve both the exact same paper position and
   // the full mobile water front. Bound the queued work between pauses.
   for(let frames=Math.round(seconds*ticksPerSecond);frames>0;frames-=30){
    e.advance(Math.min(frames,30)*e.substeps)
    gl.finish()
    check()
    await pause(60)
   }
  }
  function render(c,x,y,w,h,zoom,view=0){
   if(surface.width!==w||surface.height!==h){
    surface.width=w
    surface.height=h
   }
   e.render({zoom,center,view})
   check()
   // One source pixel to one output pixel. No filtering or overlays.
   c.drawImage(surface,x,y)
  }
  function text(c,value,x,y,font,color=ivory,align='left'){
   c.fillStyle=color
   c.font=font
   c.textAlign=align
   c.fillText(value,x,y)
  }
  function plate(h,cn,en,meta){
   const p=document.createElement('canvas')
   p.width=width
   p.height=h
   const c=p.getContext('2d',{alpha:false})
   c.fillStyle='#132e2b'
   c.fillRect(0,0,width,h)
   text(c,cn,margin,103,'64px '+kai)
   text(c,en,margin+297,100,'48px '+roman)
   text(c,meta,width-margin,97,'28px '+mono,muted,'right')
   c.fillStyle='#4b6157'
   c.fillRect(margin,145,width-2*margin,2)
   c.fillStyle=vermilion
   c.fillRect(margin,144,90,4)
   return c
  }
  try{
   if(names.includes('matrix')){
    const c=plate(1840,'五纸五墨','Paper and pigment','R = 30    /    2.50 s    /    SEED 1701')
    const w=388,h=292,gap=10,left=width-margin-5*w-4*gap
    for(const [j,paper] of Object.keys(papers).entries()){
     const x=left+j*(w+gap)
     if(j)e.setPaper(paper)
     text(c,papers[paper].name,x+w/2,200,'39px '+kai,ivory,'center')
     text(c,stock[j],x+w/2,244,'32px '+roman,muted,'center')
     for(const [i,ink] of Object.keys(pigments).entries()){
      const y=276+i*(h+gap)
      if(!j){
       text(c,pigments[ink].name,margin,y+140,'49px '+kai)
       text(c,inks[i],margin+2,y+191,'34px '+roman,muted)
      }
      await expose(ink,2.5)
      render(c,x,y,w,h,6.75)
     }
     console.log('Five exposures on',paper)
     await pause(260)
    }
    await window.savePlate('matrix',c.canvas.toDataURL())
   }
   if(names.includes('microscope')){
    if(names.includes('matrix'))e.setPaper('gold-flecked')
    // Two large seeded flecks, near (456,534) and (497,495), intercept
    // opposite edges of the drop. No virtual masks or manual retouching.
    await expose('cinnabar',1)
    const c=plate(1280,'朱砂洒金','Cinnabar on gold-flecked Xuan','8×    /    1.00 s    /    SEED 1701')
    for(const [i,[cn,en]] of [['光学成画','Optical reflectance'],['纸纤维与水墨','Fibres, water and pigment']].entries()){
     const x=margin+i*1130
     render(c,x,185,1110,960,8,i)
     text(c,cn,x,1223,'43px '+kai)
     text(c,en,x+1110,1220,'36px '+roman,muted,'right')
    }
    await window.savePlate('microscope',c.canvas.toDataURL())
   }
  }finally{e.dispose()}
 },requested.length?requested:plates)
})
