// Coordinates in a 1024 square, positive y down. Each knot carries force.
// Interpolate with a cardinal spline before feeding the ordinary stroke API.
export const titles=['破墨 · 远岫','飞白 · 劲竹','洒金 · 落印','永字 · 八法']
export const grain=[0,1.16,0,0]
export const sheets=['raw-xuan','hemp-bark','gold-flecked','half-sized']
export function score(id){
 const events=[]
 const scale=[.57,.65,.54,.77][id]
 const pos=x=>512+(x-512)*scale
 let time=0
 const black='oil-soot',gray='pine-soot',blue='indigo'
 function line(points,width,load=1,water=.45,belly=gray,tip=null,tilt=0,duration=.36){
  const count=Math.max(10,Math.ceil(duration*60),points.length*4)
  const settings={belly,tip,size:width*scale,load,water}
  for(let j=0;j<=count;j++){
   const u=j/count*(points.length-1),i=Math.min(points.length-2,Math.floor(u)),t=u-i
   const [x,y,p]=[0,1,2].map(k=>{
    const a=points[Math.max(0,i-1)][k],b=points[i][k],c=points[i+1][k],d=points[Math.min(points.length-1,i+2)][k]
    if(belly==='cinnabar')return b+(c-b)*t
    return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*b-a-3*c+d)))
   })
   events.push({at:time+j/count*duration,settings:j?null:settings,end:j===count,
    point:{x:pos(x),y:1024-pos(y),pressure:p,tiltX:tilt*.36,tiltY:tilt,time:1000*(time+j/count*duration)}})
  }
  time+=duration+.065
 }
 if(id===0){
  line([[94,530,.03],[227,435,.59],[318,469,.5],[449,343,.86],[578,416,.5],[808,487,.02]],118,.13,.4,blue,gray,-48,1.05)
  line([[232,584,.01],[409,502,.44],[568,463,.59],[699,369,.84],[746,405,.75],[925,582,.03]],128,.26,.52,gray,black,54,1.1)
  line([[968,651,.03],[808,589,.41],[730,555,.5],[651,526,.84],[578,552,.7],[446,626,.04]],110,.8,.63,gray,black,-36,.77)
  events.push({at:time+.15,water:[pos(652),1024-pos(570),37]})
  time+=1.1
  line([[49,593,.02],[192,654,.32],[319,723,.88],[426,737,.48],[612,762,.01]],94,.83,.46,gray,black,47,.8)
  for(const [x,y,w] of [[283,797,386],[503,824,239],[540,676,246],[175,578,176],[139,757,240],[386,851,153]]){
   line([[x,y,.04],[x+w*.32,y-3,.4],[x+w,y+2,.01]],11,.31,.39,gray,null,0,.17)
  }
  for(const [x,y,k] of [[490,183,1],[588,146,.68],[386,173,.48]]){
   line([[x-52*k,y-11*k,.02],[x-23*k,y-19*k,.57],[x,y,.21],[x+21*k,y-33*k,.51],[x+46*k,y-21*k,.01]],8*k,1.12,.107,black,null,0,.24)
  }
 }else if(id===1){
  for(const [x,y,a,b] of [[268,1040,308,765],[309,755,362,467],[365,458,429,196],[432,187,488,-38],[128,1035,145,850],[146,844,157,611],[158,606,146,369]]){
   const far=x<200,w=far?33:63
   line([[x,y,.61],[(x+a)/2-3,(y+b)/2,.69],[a,b,.63]],w,far?.33:.94,.161,gray,null,12,.23)
   line([[a-w*.49,b-6,.03],[a-w*.32,b-1,.74],[a+w*.04,b+2,.41],[a+w*.35,b-3,.68],[a+w*.51,b-10,.01]],11,far?.52:1,.19,black,null,-18,.18)
  }
  const branch=pts=>line(pts,14,.98,.29,black,null,0,.24)
  branch([[306,757,.92],[434,592,.72],[578,502,.42],[737,443,.03]])
  branch([[449,582,.73],[559,562,.44],[717,602,.04]])
  branch([[362,462,.92],[448,345,.72],[607,266,.51],[769,213,.05]])
  branch([[362,463,.83],[285,361,.57],[140,286,.03]])
  branch([[157,606,.57],[247,531,.31],[273,468,.01]])
  function fan(x,y,dirs,light=1){
   for(const [a,b,w=39] of dirs){
    line([[x,y,.065],[x+a*.32-b*.063,y+b*.32+a*.063,.91],[x+a*.68-b*.056,y+b*.68+a*.056,.5],[x+a,y+b,.006]],w*.75,light*1.18,.267,black,null,0,.235)
   }
  }
  fan(203,548,[[4,-167,23],[89,-124,24],[65,108,19]],.49)
  fan(254,346,[[-193,-42],[-130,80,32],[-88,-176],[-12,-124,27]])
  fan(555,291,[[107,-184],[4,-182,32],[184,-66],[145,72,45]])
  fan(705,237,[[151,-100,29],[219,2],[152,88,26]])
  fan(605,485,[[165,-117],[224,-22,46],[146,73],[42,138,30]])
  fan(531,559,[[126,149],[50,211,45],[-39,132,31]])
  fan(685,593,[[239,27,33],[144,131,44],[42,159,32]])
 }else if(id===3){
  // 永 — five pen-down gestures, with pressure knots in writing order.
  line([[419,88,.02],[459,108,.38],[521,155,.88],[538,187,.72],[511,194,.25],[478,182,.01]],93,1.12,.36,black,null,26,.62)
  line([[253,345,.04],[292,330,.66],[407,306,.41],[515,275,.48],
    [546,287,.82],[563,310,.94],[534,376,.56],[531,598,.65],
    [535,789,.72],[520,862,.96],[496,884,.67],[457,852,.4],[360,777,.008]],103,1.16,.32,black,null,-12,1.93)
  line([[132,533,.06],[176,548,.62],[313,508,.36],[386,478,.68],
    [410,490,.81],[378,562,.63],[263,713,.5],[103,817,.01]],89,.99,.259,black,null,14,1.03)
  line([[775,310,.05],[792,353,.72],[735,410,.61],[616,485,.3],[543,514,.015]],83,1,.25,black,null,-16,.67)
  line([[545,454,.025],[579,516,.36],[680,659,.55],[785,751,.9],
    [850,784,.98],[888,792,.62],[971,808,.005]],110,1.13,.222,black,null,21,1.13)
 }else{
  const pts=[]
  for(let i=0;i<=32;i++){
   const t=i/32,a=2.26+6.04*t,r=308+30*Math.sin(t*4.6)+12*Math.sin(5*a)
   pts.push([489+r*Math.cos(a),477+r*Math.sin(a),.045+.94*Math.sin(Math.PI*t)**.62*(.83+.15*Math.sin(11*t))])
  }
  line(pts,168,1.62,.49,black,gray,36,2.32)
  line([[327,145,.02],[520,98,.48],[682,151,.31],[768,230,.01]],23,.79,.17,gray,null,0,.43)
  time+=2.5
  // A carved mountain seal, all channels applied in the same physical tick.
  const seal=time
  for(const path of [[[728,750],[859,750],[859,889],[728,889],[728,746]],
    [[749,778],[749,834],[837,834],[837,778]],[[794,767],[794,833]],[[747,862],[841,862]]]){
   time=seal
   line(path.map(([x,y])=>[x+48,y+45,.9]),16,1.95,.323,'cinnabar',null,0,.05)
   for(const ev of events.slice(-Math.max(10,path.length*4)-1)){
    ev.at=seal
    ev.stamp=true
   }
  }
 }
 let cursor=0
 function camera(seconds){
  const focus=id===2?Math.max(0,Math.min(1,(seconds-2.83)/.8,(5.34-seconds)/.9)):0
  const k=focus*focus*(3-2*focus)
  return {zoom:1/scale+(8-1/scale)*k,center:[512-185*k,512+83*k]}
 }
 return {zoom:1/scale,camera,duration:time,play(e,seconds,hear){
  while(cursor<events.length&&events[cursor].at<=seconds){
   const {settings,point,end,water,stamp}=events[cursor++]
   if(water)e.dropWater(...water)
   else{
    if(!stamp)hear?.(point,settings,end)
    else if(cursor===events.length)hear?.(point,null,true,true)
    if(settings)e.beginStroke(point,settings)
    else e.moveStroke(point)
    if(end)e.endStroke()
   }
  }
  return cursor===events.length
 }}
}
