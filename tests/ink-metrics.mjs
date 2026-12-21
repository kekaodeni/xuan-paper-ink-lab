export function measure(e,size=192){
 const rect=[512-size/2,512-size/2,size,size]
 const read=(i,l)=>e.read(i,l,rect)
 const A=read(0,'film'),H=read(1,'film'),P=read(0,'mass'),V=read(1,'mass'),
  F=read(2,'mass'),Z=read(3,'mass'),W=read(2,'water'),B=read(0,'paper')
 const total=[0,0,0,0,0],layers=[0,0,0],rings=new Float64Array(90),counts=new Float64Array(90)
 const radii=new Float64Array(128)
 let water=0,film=0,spread=0,peak=0,wet=0,ink=0,leak=0,edge=0,edgeN=0,bulk=0,bulkN=0,xx=0,yy=0,errors=0
 let vx=0,vy=0,vw=0,fw=0,mean=0
 for(let j=0;j<size*size;j++){
  const i=4*j,x=j%size-size*.5+.5,y=Math.floor(j/size)-size*.5+.5
  const r2=x*x+y*y,r=Math.floor(Math.sqrt(r2))
  let amount=0
  for(let k=0;k<5;k++){
   const a=k===4?H[i]:A[i+k],p=k===4?V[i]:P[i+k],f=k===4?Z[i]:F[i+k]
   const sum=a+p+f
   if(Math.min(a,p,f)<0||!Number.isFinite(sum))errors++
   total[k]+=sum;layers[0]+=a;layers[1]+=p;layers[2]+=f;amount+=sum
  }
  const w=W[i+1]+H[i+1]
  if(!Number.isFinite(w)||w<0)errors++
  film+=H[i+1];water+=w
  peak=Math.max(peak,amount)
  spread+=amount*r2;xx+=amount*x*x;yy+=amount*y*y
  if(w>.015)wet++
  if(amount>.015){
   ink++
   const k=Math.floor((Math.atan2(y,x)+Math.PI)*64/Math.PI)%128
   radii[k]=Math.max(radii[k],Math.sqrt(r2))
  }
  if(B[i+3]>=.9999)leak+=amount+w
  else if(r<24){
   if([4,-4,4*size,-4*size].some(o=>B[i+3+o]>=.9999)){edge+=amount;edgeN++}
   else{bulk+=amount;bulkN++}
   vx+=B[i]*amount;vy+=B[i];vw+=B[i]**2;fw+=amount**2;mean+=amount
  }
  if(r<90){rings[r]+=amount;counts[r]++}
 }
 const n=bulkN+edgeN
 // Detect each ray's support from the same 0.015 threshold. Do not select
 // local maxima. Compare the outer 12% with the preceding 12% of that ray.
 const zones=[0,0],samples=[0,0]
 for(let j=0;j<size*size;j++){
  const x=j%size-size*.5+.5,y=Math.floor(j/size)-size*.5+.5
  const k=Math.floor((Math.atan2(y,x)+Math.PI)*64/Math.PI)%128
  const t=Math.hypot(x,y)/radii[k]
  if(!(t>.76&&t<=1))continue
  const bin=t>.88?0:1,i=4*j
  for(let c=0;c<4;c++)zones[bin]+=F[i+c]
  zones[bin]+=Z[i]
  samples[bin]++
 }
 const meanR=radii.reduce((a,b)=>a+b)/128
 const cv=Math.sqrt(radii.reduce((a,b)=>a+(b-meanR)**2,0)/128)/meanR
 const band=(a,b)=>rings.slice(a,b).reduce((x,y)=>x+y)/counts.slice(a,b).reduce((x,y)=>x+y)
 return {total,layers,errors,film,water,peak,leak,cv,rim:band(31,36),shoulder:band(26,30),
  frontFixed:zones[0]/samples[0],innerFixed:zones[1]/samples[1],foilRatio:edgeN?(edge/edgeN)/(bulk/bulkN):null,
  heightCorrelation:(vx-mean*vy/n)/Math.sqrt((vw-vy*vy/n)*(fw-mean*mean/n)),
  rx:Math.sqrt(xx/yy),rms:Math.sqrt(spread/total.reduce((a,b)=>a+b)),wetRadius:Math.sqrt(wet/Math.PI),
  pigmentRadius:Math.sqrt(ink/Math.PI),rings:Array.from(rings,(v,i)=>+(v/counts[i]).toFixed(5))}
}
