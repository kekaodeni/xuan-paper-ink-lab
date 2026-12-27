// The same world rectangle drives layout, pointer coordinates, the
// microscope and the offscreen PNG. No independent CSS x/y camera zoom.
export const sheetWidth=1792,sheetHeight=1024
export function viewport(square=false){
 const w=square?sheetHeight:sheetWidth,h=sheetHeight
 const size=[w,h],middle=[w/2,h/2]
 function constrain(point,zoom){
  return point.map((x,i)=>{
   const pad=middle[i]/zoom
   return Math.max(pad,Math.min(size[i]-pad,x))
  })
 }
 function at(origin,p,zoom){
  return origin.map((v,i)=>v+size[i]*p[i]/zoom)
 }
 function pan(origin,start,end,zoom){
  return at(origin,end.map((v,i)=>start[i]-v),zoom)
 }
 function backing(cssWidth,ratio){
  const scale=Math.max(1,Math.round(cssWidth*ratio/(square?1:7)))
  return square?[scale,scale]:[7*scale,4*scale]
 }
 return {w,h,middle,at,pan,constrain,backing}
}
