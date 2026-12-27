import {shader} from './gpu.mjs'
export async function solver(g,map,{precision='fp16',capillary=.18,omega=1,uniformSheet=false}){
 const {gl}=g
 if(!['fp16','fp32'].includes(precision)||!(omega>0&&omega<=1)||!(capillary>=0&&capillary<=2))throw Error('invalid solver parameters')
 const half=precision==='fp16'
 const code=(await shader('lbm-collide-stream')).replace('// EVAPORATE',await shader('evaporate-fix'))
 const p=g.program(half?code.replace('#version 300 es','#version 300 es\n#define HALF'):code)
 const wet=g.program(code.replace('#version 300 es','#version 300 es\n#define INK'+(half?'\n#define HALF':'')))
 const alloc=()=>g.plane([half?gl.RGBA16F:gl.RGBA32F,half?gl.RGBA16F:gl.RGBA32F,gl.RGBA32F])
 let resistance=1
 let current=alloc(),next=alloc(),bounds=null
 function clear(){
  for(const t of [current,next]){
   gl.bindFramebuffer(gl.FRAMEBUFFER,t.f)
   gl.clear(gl.COLOR_BUFFER_BIT)
  }
  bounds=null
 }
 function run(drop,ink){
  if(!bounds&&!drop)return
  let [x,y,r]=drop??[0,0,0]
  const [l,b,h,t]=bounds??[g.width,1024,0,0]
  bounds=drop?[Math.min(l,x-r-1),Math.min(b,y-r-1),Math.max(h,x+r+1),Math.max(t,y+r+1)]:[l-1,b-1,h+1,t+1]
  const [left,bottom,right,top]=bounds=bounds.map((v,i)=>Math.max(0,Math.min(i%2?g.height:g.width,i<2?Math.floor(v):Math.ceil(v))))
  const [axial,diag,state]=current.tex
  const textures={axial,diag,state,paper:map.tex[0],axis:map.tex[1]}
  if(ink)Object.assign(textures,{film:ink.film,network:map.tex[2],pressureMap:ink.pressure})
  g.draw(ink?wet:p,next,textures,
   {init:+!!drop,drop:[x,y,r],capillary,resistance,omega,uniformSheet:+uniformSheet,...ink?.params},0,ink?.area??[left,bottom,right-left,top-bottom])
  ;[current,next]=[next,current]
 }
 clear()
 return {clear,run,tune(c,r){capillary=c;resistance=r},get current(){return current},get older(){return next},setBounds(box){bounds=box}}
}
