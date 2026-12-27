export const viewports=[
 [2560,1440],[1920,1080],[1536,864],[1440,900],[1366,768],[1280,720],[1171,752],[1151,690],
 [1120,784],[1024,768],[930,760],[851,671],[850,1080],[820,740],[768,1024],[600,844],[560,810],
 [430,932],[430,844],[414,780],[390,844],[360,740],[360,711],[375,667],[320,640],[320,568],
 [1024,600],[932,430],[844,390],[740,360],[667,375],[568,320]
]
export function layout(){
 const r=s=>{
  const {left:x,top:y,width:w,height:h,right:u,bottom:v}=document.querySelector(s).getBoundingClientRect()
  return {x,y,w,h,u,v}
 }
 const visible=(a,b)=>a.w>0&&b.w>0&&Math.min(a.u,b.u)-Math.max(a.x,b.x)>.18&&Math.min(a.v,b.v)-Math.max(a.y,b.y)>.18
 const sheet=r('canvas'),inspect=document.querySelector('aside:not([hidden])')
 const pane=inspect?r('aside:not([hidden])'):null
 const warnings=[]
 const names=['.brand','#demos','.actions','#inscription','canvas','#inks','footer']
 if(pane)names.push('#'+inspect.id)
 const bounds=Object.fromEntries(names.map(name=>[name,r(name)]))
 for(const [key,rect] of Object.entries(bounds)){
  if(!rect.w)continue
  if(rect.x<-.1||rect.y<-.1||rect.u>innerWidth+.15||rect.v>innerHeight+.15)warnings.push(key+' clipped')
  for(const [id,b] of Object.entries(bounds))if(id>key&&visible(rect,b))warnings.push(key+' hits '+id)
 }
 const off=[]
 for(const b of document.querySelectorAll('header button,#dock button,#inks button')){
  const rect=b.getBoundingClientRect()
  if(!b.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)))off.push(b.textContent||b.title)
 }
 if(off.length)warnings.push('controls: '+off.join(','))
 const frame=document.querySelector('canvas')
 const rule=r('#rule'),delta=rule.w?Math.abs(rule.x+rule.w/2-(sheet.x+sheet.w*parseInt(document.querySelector('#rule').getAttribute('aria-valuenow'))/100)):0
 const overflow=[document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight]
 const ratio=document.documentElement.dataset.square!=null?1:1.75
 if(Math.abs(sheet.w-sheet.h*ratio)>.12)warnings.push('canvas projection')
 if(overflow.some(v=>v>0))warnings.push('page overflow '+overflow)
 if(delta>.2)warnings.push('split '+delta)
 const scroll=inspect?[inspect.scrollWidth-inspect.clientWidth,inspect.scrollHeight-inspect.clientHeight]:[0,0]
 if(scroll[0]>0)warnings.push('inspector width '+scroll[0])
 return {port:[innerWidth,innerHeight],pane:inspect?.id??'',sheet,overflow,scroll,delta,
  pixels:[frame.width,frame.height],warnings,...(warnings.length?{bounds}:{})}
}
