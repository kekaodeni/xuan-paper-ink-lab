export const screen = `#version 300 es
void main(){
 vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(2.*p-1.,0.,1.);
}`
export async function shader(name){
 const res=await fetch(new URL('./shaders/'+name+'.glsl',import.meta.url))
 if(!res.ok) throw Error(name+' '+res.status)
 return res.text()
}
export function device(canvas){
 const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false})
 if(!gl) throw Error('需要 WebGL 2')
 const info=gl.getExtension('WEBGL_debug_renderer_info')
 const caps={renderer:gl.getParameter(info?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),
  mrt:gl.getParameter(gl.MAX_DRAW_BUFFERS),size:gl.getParameter(gl.MAX_TEXTURE_SIZE)}
 for(const ext of ['EXT_color_buffer_float','OES_texture_float_linear','OES_texture_half_float_linear'])
  caps[ext]=!!gl.getExtension(ext)
 if(!caps.EXT_color_buffer_float||caps.mrt<4||caps.size<2048)throw Error('设备不支持浮点 MRT 或 2048² 纹理')
 const programs=[],targets=new Set()
 function program(frag,vert=screen){
  const p=gl.createProgram()
  for(const [type,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
   const s=gl.createShader(type)
   gl.shaderSource(s,src)
   gl.compileShader(s)
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
   gl.attachShader(p,s)
   gl.deleteShader(s)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  programs.push(p)
  const loc={}
  for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
   const {name}=gl.getActiveUniform(p,i)
   loc[name]=gl.getUniformLocation(p,name)
  }
  return {p,loc}
 }
 function target(n,formats){
  const f=gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER,f)
  const tex=formats.map((fmt,i)=>{
   const t=gl.createTexture()
   gl.bindTexture(gl.TEXTURE_2D,t)
   gl.texStorage2D(gl.TEXTURE_2D,1,fmt,n,n)
   for(const a of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,a,gl.NEAREST)
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t,0)
   return t
  })
  gl.drawBuffers(tex.map((_,i)=>gl.COLOR_ATTACHMENT0+i))
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('浮点帧缓冲不完整 '+formats)
  const out={n,f,tex,free(){
   tex.forEach(t=>gl.deleteTexture(t))
   gl.deleteFramebuffer(f)
   targets.delete(out)
  }}
  targets.add(out)
  return out
 }
 function draw({p,loc},out,inputs={},values={},count=0,box,vertices=34){
  gl.bindFramebuffer(gl.FRAMEBUFFER,out?.f??null)
  gl.viewport(0,0,out?.n??canvas.width,out?.n??canvas.height)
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
 return {gl,caps,program,target,draw,dispose(){
  for(const t of targets)t.free()
  programs.forEach(p=>gl.deleteProgram(p))
 }}
}
