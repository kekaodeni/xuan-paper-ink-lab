import {browserTest} from './browser.mjs'
import {mkdir,writeFile,mkdtemp,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
const out='docs/showcase/'
await mkdir(out,{recursive:true})
const dir=await mkdtemp(join(tmpdir(),'ink-frames-'))
const frames=process.argv.includes('--motion')
try{
 await browserTest(async page=>{
  const save=async(name,url)=>{
   if(!/^(cover|matrix|microscope|\d{3})$/.test(name))throw Error(name)
   await writeFile(join(/^\d/.test(name)?dir:out,name+'.png'),Buffer.from(url.split(',')[1],'base64'))
  }
  await page.exposeFunction('saveAsset',save)
  await page.evaluate(async frames=>{
   const {score}=await import('/studio/scores.mjs')
   const {papers,pigments}=await import('/engine/index.mjs')
   const e=await create(canvas,{paper:'gold-flecked'})
   const gl=canvas.getContext('webgl2')
   const sheet=(w,h)=>{
    const c=document.createElement('canvas')
    c.width=w;c.height=h
    return c.getContext('2d')
   }
   function draw(c,w,h,view={},x=0,y=0){
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    e.render(view)
    c.drawImage(canvas,x,y)
    if(gl.getError())throw Error('render')
   }
   function label(c,s,x,y,font,color='#1c3532'){
    c.fillStyle=color;c.font=font;c.fillText(s,x,y)
   }
   const ivory='#f5eed9',jade='#112826'
   const send=(c,id)=>window.saveAsset(id,c.canvas.toDataURL())
   const ring=score(2),shift=p=>({...p,x:p.x+192})
   const brush={beginStroke:(p,o)=>e.beginStroke(shift(p),o),moveStroke:p=>e.moveStroke(shift(p)),endStroke:()=>e.endStroke()}
   const hero=sheet(2400,1260),anim=sheet(960,504)
   function title(c){
    c.save();c.scale(c.canvas.width/960,c.canvas.width/960)
    label(c,'墨 理',62,117,'bold 55px KaiTi')
    c.fillStyle='#aa3929';c.fillRect(213,85,29,33)
    label(c,'宣',216,110,'23px KaiTi',ivory)
    label(c,'Xuan Paper',60,228,'64px Georgia')
    label(c,'Ink Lab',60,297,'64px Georgia')
    c.fillStyle='#a1402e';c.fillRect(65,357,54,2)
    label(c,'REAL-TIME INK  /  WEBGL 2',64,401,'bold 14px Consolas')
    c.restore()
   }
   function divide(c,f,title){
    const x=Math.round(960*f)
    c.fillStyle=ivory;c.fillRect(x,0,2,504)
    c.fillStyle=jade;c.fillRect(26,437,287,40)
    label(c,title,39,462,'bold 15px Consolas',ivory)
   }
   const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)}
   let idx=0
   const emit=()=>send(anim,String(idx++).padStart(3,'0'))
   // Step the actual studio score in 60 Hz time, capture every third tick.
   for(let i=0;i<360;i++){
    ring.play(brush,i/60)
    e.step()
    if(frames&&i%3===2){
     const t=i/60
     const f=1-.33*smooth((t-1.32)/1.4)+.33*smooth((t-3.48)/1.4)
     draw(anim,960,504,{zoom:960/504,view:2,split:f})
     title(anim)
     if(f<.998){anim.fillStyle=ivory;anim.fillRect(Math.round(f*960),0,2,504)}
     await emit()
    }
   }
   draw(hero,2400,1260,{zoom:2400/1260});title(hero)
   await send(hero,'cover')
   console.log('cover')
   e.clear();e.setPigment('cinnabar');e.dropInk()
   for(let i=0;i<120;i++){
    e.step()
    if(frames&&i%3===2){
     const f=.72-.4*smooth(i/119)
     draw(anim,960,504,{zoom:8,view:2,split:f})
     divide(anim,f,'08×   /   CINNABAR  +  FLOW')
     await emit()
    }
    if(i===59){
     const c=sheet(2400,1000)
     c.fillStyle=jade;c.fillRect(0,0,2400,1000)
     label(c,'洒金宣   /   Gold-flecked Xuan',39,80,'46px Georgia',ivory)
     label(c,'CINNABAR    +    1.00 s    /    8×',1750,78,'30px Consolas',ivory)
     ;[0,1,2].forEach((view,j)=>{
      const x=39+780*j
      draw(c,762,762,{zoom:8,view},x,124)
      label(c,['01    Optical reflectance','02    Fibre network','03    Pore velocity'][j],x,953,'32px Georgia',ivory)
     })
     await send(c,'microscope')
    }
   }
   if(frames){
    for(let i=0;i<40;i++){
     e.advance(3)
     const f=.32+.35*smooth(i/39)
     draw(anim,960,504,{view:1,zoom:8,split:f})
     divide(anim,f,'08×   /   PAPER  +  FIBRES')
     await emit()
    }
   }else{
    const c=sheet(2360,2350)
    c.fillStyle=jade;c.fillRect(0,0,2360,2350)
    label(c,'纸与墨   /   Paper and pigment',54,91,'56px Georgia',ivory)
    label(c,'R = 30    /    8.00 s    /    SEED 1701',1580,87,'30px Consolas',ivory)
    const stock=['Raw Xuan','Half-sized','Alum-sized','Hemp bark','Gold-flecked']
    const inks=['Pine soot','Oil soot','Indigo','Ochre','Cinnabar']
    for(const [j,p] of Object.keys(papers).entries()){
     const x=260+j*414
     e.setPaper(p)
     label(c,stock[j],x,192,'36px Georgia',ivory)
     for(const [i,k] of Object.keys(pigments).entries()){
      const y=230+i*414
      if(!j){
       label(c,pigments[k].name,54,y+189,'44px KaiTi',ivory)
       label(c,inks[i],54,y+242,'31px Georgia','#c7beaa')
      }
      e.clear();e.setPigment(k);e.dropInk();e.step(8)
      draw(c,402,402,{zoom:6},x,y)
     }
     console.log(p)
    }
    await send(c,'matrix')
   }
   e.dispose()
  },frames)
  if(frames)return
  await page.setViewport({width:1600,height:1000,deviceScaleFactor:1.5})
  for(const lab of [false,true]){
   await page.goto(new URL(lab?'/?demo=0&paper=gold-flecked&pigment=cinnabar&view=2&zoom=8&split=.55':'/?demo=1',page.url()).href)
   await page.waitForSelector('#frame[aria-busy=false]')
   if(lab){
    await page.click('#again')
    await new Promise(r=>setTimeout(r,360))
   }else await page.waitForFunction(()=>parseInt(document.querySelector('#meter').textContent)>1800)
   await page.click('#pause')
   await page.mouse.move(2,2)
   await new Promise(r=>setTimeout(r,2400))
   await page.screenshot({path:out+(lab?'lab':'studio')+'.png'})
  }
 })
 if(frames){
  const run=(...args)=>execFileSync('ffmpeg',['-v','error','-y','-framerate','20','-i',join(dir,'%03d.png'),...args])
  const palette=join(dir,'palette.png')
  run('-vf','palettegen=stats_mode=diff',palette)
  run('-i',palette,'-lavfi','paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle','-loop','0',out+'ink.gif')
 }
}finally{await rm(dir,{recursive:true,force:true})}
