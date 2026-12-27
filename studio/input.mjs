// Native pen angles are measured in screen coordinates and are never
// reconstructed. A mouse has only the path, so a chosen side load is
// measured *across* its local tangent, even when writing vertically.
export function orientation(p,ev,driver,angle,size){
 if(ev.pointerType==='pen')return {pressure:ev.pressure,tiltX:ev.tiltX,tiltY:ev.tiltY}
 if(!angle)return {tiltX:0,tiltY:0}
 const a=driver.last
 driver.last=p
 if(!a)return {tiltX:0,tiltY:angle}
 const dx=p.x-a.x,dy=p.y-a.y,dist=Math.hypot(dx,dy)
 if(dist>.00001){
  const target=Math.atan2(dy,dx)
  if(driver.az===undefined)driver.az=target
  const d=target-driver.az
  driver.az+=Math.atan2(Math.sin(d),Math.cos(d))*(1-Math.exp(-dist/(.65+.17*size)))
 }
 const r=Math.tan(angle*Math.PI/180),az=driver.az??0
 return {tiltX:Math.atan(Math.sin(az)*r)*180/Math.PI,tiltY:Math.atan(Math.cos(az)*r)*180/Math.PI}
}
export function zoomAt(zoom,center,p,e,width=1024){
 // Precision touchpads dispatch pinch as ctrl+wheel. Normal wheels use
 // their native line/page/pixel delta mode. Keep the focus under the hand.
 const unit=e.deltaMode===1?.044:e.deltaMode===2?.46:e.ctrlKey?.009:.002
 const level=Math.max(1,Math.min(8,zoom*Math.exp(-e.deltaY*unit)))
 return {zoom:level,center:center.map((v,i)=>v+(i?1024:width)*p[i]*(1/zoom-1/level))}
}
