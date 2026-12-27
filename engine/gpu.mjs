export const screen = `#version 300 es
void main(){
 vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(2.*p-1.,0.,1.);
}`
// Only source text is shared. Contexts own all of their GL objects.
const sources=new Map()
export function shader(name){
 if(!sources.has(name)){
  const source=fetch(new URL('./shaders/'+name+'.glsl',import.meta.url)).then(res=>{
   if(!res.ok)throw Error(name+' '+res.status)
   return res.text()
  }).catch(err=>{sources.delete(name);throw err})
  sources.set(name,source)
 }
 return sources.get(name)
}
// A pore is one square lattice cell at every aspect. Width is fixed for
// one device so the compiler can fold the link/boundary tests in the LBM.
export function device(canvas,width=1024){
 const height=1024
 if(!Number.isInteger(width)||width<height||width>2048||width%16)throw RangeError('gridWidth must be 1024…2048 in 16-cell tiles')
 const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false})
 if(!gl) throw Error('需要 WebGL 2')
 const info=gl.getExtension('WEBGL_debug_renderer_info')
 const caps={width,height,renderer:gl.getParameter(info?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),
  mrt:gl.getParameter(gl.MAX_DRAW_BUFFERS),size:gl.getParameter(gl.MAX_TEXTURE_SIZE)}
 for(const ext of ['EXT_color_buffer_float','OES_texture_float_linear','OES_texture_half_float_linear'])
  caps[ext]=!!gl.getExtension(ext)
 if(!caps.EXT_color_buffer_float||caps.mrt<4||caps.size<width*2)throw Error('需要浮点 MRT 与 '+(width*2)+' × 2048 纹理支持')
 const bytesPerTexel=new Map([[gl.RGBA32F,16],[gl.RG32F,8],[gl.R32F,4],[gl.RGBA16F,8],[gl.RG16F,4],[gl.R16F,2],[gl.RGBA8,4]])
 let bytes=0,peak=0
 // Payload only, excluding driver padding, buffers and browser swap chains.
 const storage=()=>({bytes,peak,attachments:[...targets].reduce((s,t)=>s+t.tex.length,0)})
 const header=`#version 300 es
#define SHEET vec2(${width}.,1024.)
#define LAST_CELL ivec2(${width-1},1023)
#define LAST_FIBRE ivec2(${2*width-1},2047)
#define WIDE_SHEET ${+(width!==height)}`
 const programs=[],targets=new Set(),pending=[]
 const parallel=gl.getExtension('KHR_parallel_shader_compile')
 caps.parallel=!!parallel
 function program(frag,vert=screen){
  const p=gl.createProgram()
  const stages=[]
  for(const [type,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
   const s=gl.createShader(type)
   gl.shaderSource(s,src.replace('#version 300 es',header))
   gl.compileShader(s)
   stages.push(s)
   gl.attachShader(p,s)
  }
  gl.linkProgram(p)
  programs.push(p)
  const loc={}
  pending.push({p,stages,loc})
  return {p,loc}
 }
 // Queue all links before inspecting any one of them. A synchronous
 // status check for every stage would serialize the compiler workers.
 async function ready(){
  while(parallel&&pending.some(({p})=>!gl.getProgramParameter(p,parallel.COMPLETION_STATUS_KHR))){
   if(gl.isContextLost())throw Error('WebGL context lost during shader compilation')
   await new Promise(resolve=>setTimeout(resolve,8))
  }
  linkPending()
 }
 // Low-level consumers may construct only the paper generator and call
 // set() directly. Their first draw must resolve every pending uniform too.
 function linkPending(){
  for(const {p,stages,loc} of pending){
   if(!gl.getProgramParameter(p,gl.LINK_STATUS)){
    const messages=stages.map(s=>gl.getShaderInfoLog(s)).filter(Boolean)
    throw Error([...messages,gl.getProgramInfoLog(p)].join('\n'))
   }
   for(const s of stages)gl.deleteShader(s)
   stages.length=0
   const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)
   for(let i=0;i<n;i++){
    const {name}=gl.getActiveUniform(p,i)
    loc[name]=gl.getUniformLocation(p,name)
   }
  }
  pending.length=0
 }
 function plane(formats,factor=1){return target(height*factor,formats,width*factor)}
 // Keep target(n,formats) square for independent client-supplied GPU probes.
 function target(n,formats,w=n){
  const f=gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER,f)
  const tex=formats.map((fmt,i)=>{
   const t=gl.createTexture()
   gl.bindTexture(gl.TEXTURE_2D,t)
   gl.texStorage2D(gl.TEXTURE_2D,1,fmt,w,n)
   for(const a of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,a,gl.NEAREST)
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t,0)
   return t
  })
  gl.drawBuffers(tex.map((_,i)=>gl.COLOR_ATTACHMENT0+i))
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('浮点帧缓冲不完整 '+formats)
  const size=w*n*formats.reduce((s,fmt)=>s+(bytesPerTexel.get(fmt)??0),0)
  bytes+=size;peak=Math.max(peak,bytes)
  const out={n,width:w,height:n,f,tex,free(){
   if(!targets.has(out))return
   bytes-=size
   tex.forEach(t=>gl.deleteTexture(t))
   gl.deleteFramebuffer(f)
   targets.delete(out)
  }}
  targets.add(out)
  return out
 }
 function draw({p,loc},out,inputs={},values={},count=0,box,vertices=34){
  if(pending.length)linkPending()
  gl.bindFramebuffer(gl.FRAMEBUFFER,out?.f??null)
  gl.viewport(0,0,out?.width??canvas.width,out?.height??canvas.height)
  gl.useProgram(p)
  let i=0
  for(const [k,t] of Object.entries(inputs)){
   gl.activeTexture(gl.TEXTURE0+i)
   gl.bindTexture(gl.TEXTURE_2D,t)
   gl.uniform1i(loc[k],i++)
  }
  for(const [k,v] of Object.entries(values)){
   if(loc[k]) Array.isArray(v)?gl['uniform'+v.length+'fv'](loc[k],v):gl.uniform1f(loc[k],v)
  }
  if(box){
   gl.enable(gl.SCISSOR_TEST)
   for(const rect of Array.isArray(box[0])?box:[box]){
    gl.scissor(...rect)
    gl.drawArrays(gl.TRIANGLES,0,3)
   }
   gl.disable(gl.SCISSOR_TEST)
  }else if(count)gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,vertices,count)
  else gl.drawArrays(gl.TRIANGLES,0,3)
 }
 return {gl,caps,width,height,program,ready,target,plane,storage,draw,dispose(){
  for(const {stages} of pending)for(const s of stages)gl.deleteShader(s)
  pending.length=0
  for(const t of targets)t.free()
  programs.forEach(p=>gl.deleteProgram(p))
 }}
}
