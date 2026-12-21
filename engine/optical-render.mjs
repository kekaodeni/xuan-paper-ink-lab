import {shader} from './gpu.mjs'
import {pigments} from './presets.mjs'
export async function optics(g){
 const code=(await shader('inspect')).replace('// SAMPLER',await shader('sample'))
 const p=g.program(code)
 function sum(key){
  return Object.values(pigments).map((v,i)=>'vec3('+v[key].join(',')+')*'+(i===4?'fifth':'mass['+i+']')).join('+')+';'
 }
 const km=(await shader('render-km')).replace('// ABSORB',sum('K')).replace('// SCATTER',sum('S'))
 const archive=g.program((await shader('archive')).replace('// STACK',km.split('// END STACK')[0]))
 const paint=g.program(code.replace('#version 300 es','#version 300 es\n#define INK').replace('// OPTICS',km))
 const canvas=g.gl.canvas
 function show(map,flow,{view=0,zoom=1,center=[512,512],split=0},ink,id,live){
  const inputs={state:flow.tex[2],paper:map.tex[0],pulp:map.tex[2]}
  if(ink){
   const [mobile,heavy,fixed4,fixed5]=ink.mass.tex
   Object.assign(inputs,{nib:live?.texture??map.tex[0],foilMap:map.foil,coat:ink.film.tex[0],film:ink.film.tex[1],mobile,heavy,fixed4,fixed5,
    base4:ink.base.tex[0],front:ink.base.tex[1],back:ink.base.tex[2],loss:ink.base.tex[3]})
  }
  g.draw(ink?paint:p,null,inputs,{view,zoom,center,split,nibRect:live?.bounds??[0,0,0,0],
   nibIds:live?.channels??[5,5],gold:+(id==='gold-flecked'),size:[canvas.width,canvas.height]})
 }
 return {archive,show}
}
