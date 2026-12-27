// Named attachment points are part of the brush score, not inferred from
// distances to the finished drawing. Only wood can support another shoot.
// An inspectable record lets the native replay tests check ancestry.
export function branches(hand){
 const anchors=new WeakMap(),joints=[],stock=[]
 function register(kind,parent,path){
  if(!path.length)throw Error('Missing wood')
  const id=stock.length
  if(parent)attach(parent,kind,id)
  stock.push({id,kind,points:path.map(([x,y])=>[x,y])})
  path.forEach((p,i)=>anchors.set(p,{id,i}))
  return path
 }
 function attach(k,kind,child=null){
  const joint=anchors.get(k)
  if(!joint)throw Error('Detached '+kind)
  const {id,i}=joint
  const source=stock[id]
  const [x,y]=source.points[i]
  if(x!==k[0]||y!==k[1]||source.kind==='culm'&&(!i||i===source.points.length-1))
   throw Error('Invalid parent for '+kind)
  joints.push({source:id,i,x,y,kind,child})
 }
 function branch(parent,points,width,ink,water,color,tip,roll,time,gap=.022,kind='twig'){
  const [x,y]=parent
  const path=[[x,y,.68],...points]
  const axis=register(kind,parent,path)
  hand.stroke(path,width,ink,water,color,tip,roll,time,gap)
  return axis
 }
 return {register,branch,attach,record:{stock,joints}}
}
