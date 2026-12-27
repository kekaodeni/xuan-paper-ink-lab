import {hand,seal,black,soot} from './hand.mjs'
import {branches} from './growth.mjs'

// Two culms from a rock shelf, on the 1792 × 1024 paper bed.
export function grove(){
 const h=hand(),tree=branches(h)
 const {register,attach,branch}=tree
 const line=(p,w,l=.81,wet=.257,a=18,d=.169,c=soot,t=null,gap=.02)=>h.stroke(p,w,l,wet,c,t,a,d,gap)
 function cane(knots,width,k,wet){
  register('culm',null,knots)
  for(let i=1;i<knots.length;i++){
   const [x,y]=knots[i-1],[u,v]=knots[i],w=width*(1-.056*i)
   const dx=u-x,dy=v-y,l=Math.hypot(dx,dy)
   const on=(a,b,f,r=-13)=>[x+a*dx-b*dy/l,y+a*dy+b*dx/l,f,r,-19]
   line([on(.005,2,.36),on(.058,-1,.73),on(.25,-2,.64),on(.65,1,.51),on(.91,0,.58),
    on(.98,-.4,.69),on(.998,1,.41)],w,k,wet,-16,.354+.0004*l,soot,k>.7?black:null,.04)
   if(i===knots.length-1)continue
   const s=(a,b,f)=>[u+w*a,v+w*b,f]
   line([s(-.43,-.18,.018),s(-.37,-.013,.53),s(-.22,.064,.8),s(.013,.034,.54),
    s(.264,-.098,.69),s(.39,-.15,.52),s(.46,-.07,.01)],w*.174+3,k*1.31,.257,9,.107,black)
   line([s(.23,-.09,.02),s(.39,-.036,.78),s(.47,.028,.41),s(.47,.2,.001)],
    w*.112+1.52,k*1.33,.248,10,.071,black)
  }
  return knots
 }
 function wood(p,points,w,k=.95,a=-16,water=.311){
  const len=points.reduce((d,[x,y],i)=>d+Math.hypot(x-(points[i-1]??p)[0],y-(points[i-1]??p)[1]),0)
  return branch(p,points,w,k,water,k>.59?black:soot,null,a,.087+len*.00074)
 }
 // The blade grows out of a small joint. Vary the position of the belly,
 // the flex of the rib and its curvature on the last lifting stroke.
 function leaves(p,group,l=1){
  const [x,y]=p
  for(const [dx,dy,bend,w,k,wet=.287,b=.36,twist=0] of group){
   attach(p,'leaf')
   const n=Math.hypot(dx,dy),s=dx<0?-1:1
   const pt=(u,q,f,r)=>[x+dx*u-dy*q*bend/n,y+dy*u+dx*q*bend/n,f,s*r,11*s+twist]
   const pressure=.82+.09*Math.cos(.041*x+dy)
   const ink=k*l
   line([pt(0,0,.037,-4),pt(.073,.162,.255,-15),pt(b*.68,.675,pressure*.837,-21),
    pt(b,.96,pressure,-9),pt(b+(1-b)*.42,.878,.547,8),
    pt(.84,.42,.247,18),pt(.957,.109,.074,22),pt(1,0,.001,24)],
    w,ink,wet,0,.068+n*.00061,ink>.71?black:soot,null,.021+.015*(dy>0))
  }
 }

 h.mark('坡石')
 rock(line)
 h.rest(.27)
 h.mark('疏篁')
 // A single light spray rises from the shadow culm behind the rock.
 const rear=cane([[1539,927],[1521,721],[1502,467],[1474,191],[1444,-31]],31,.36,.246)
 const pale=wood(rear[2],[[1548,391,.59],[1597,348,.46],[1641,334,.32],[1664,332,.02]],9,.44)
 leaves(pale[1],[[12,-153,11,16,.98],[-18,-83,-6,12,.73]],.45)
 leaves(pale[2],[[68,-113,-16,23,.96],[92,-52,-11,18,.92]],.49)
 leaves(pale[3],[[97,51,-24,24,.83],[59,123,-9,26,.96]],.448)
 h.rest(.46)

 h.mark('劲节')
 // The wet edge holds each internode together against the dry split hair.
 const fore=cane([[1403,927],[1285,705],[1131,439],[958,165],[827,-36]],54,1.025,.215)
 h.mark('出枝')
 // Successive nodes carry a small twig, the principal spray, then the
 // answering twig. A single short division on the main spray; no crown.
 const crown=wood(fore[3],[[994,112,.58],[1045,85,.42],[1116,78,.31],[1142,81,.002]],11,.924)
 const bow=wood(fore[2],[[1056,390,.75],[951,371,.656],[824,367,.52],[697,389,.479],
  [616,424,.32],[558,463,.23],[523,482,.01]],10.4,.961,17,.278)
 const under=wood(bow[3],[[783,443,.49],[770,503,.38],[739,548,.278],[718,563,.008]],8.2,.912)
 const low=wood(fore[1],[[1307,638,.61],[1343,593,.46],[1379,566,.31],[1418,551,.005]],12,1.002)
 h.rest(.27)
 h.mark('布叶')
 // Each group is ordered from edge-on counterstroke to broad face.
 leaves(crown[1],[[38,-69,-8,12,.73]])
 leaves(crown[2],[[122,97,-7,19,.87],[75,174,-12,29,1.06,.264,.39]])
 leaves(crown[3],[[204,-7,-14,23,.99],[100,85,-13,17,.85]])
 h.rest(.17)
 leaves(bow[2],[[-29,-129,-21,18,.766]])
 leaves(bow[3],[[-154,-231,-6,26,.987,.256],[-284,-108,-16,32,1.14,.277,.423]])
 leaves(bow[5],[[-102,182,9,16,.79,.269],[-15,245,22,30,1.13,.249,.38]])
 leaves(bow[6],[[-179,-91,18,21,.95],[-304,8,34,33,1.11,.258,.391],
  [-247,119,17,22,.893]])
 h.rest(.13)
 leaves(under[1],[[139,155,-28,19,.93]])
 leaves(under[2],[[-92,69,10,17,.763]])
 leaves(under[3],[[57,171,-6,22,1.116,.272,.408],[-45,245,20,32,1.126,.256,.4],
  [-105,131,12,17,.789]])
 h.rest(.32)
 h.mark('迎风')
 leaves(low[1],[[-57,-134,4,18,.981]])
 leaves(low[2],[[38,174,-21,20,.89],[133,138,-22,24,1.061,.265,.39]])
 leaves(low[3],[[-10,-180,-20,23,1.04],[89,-93,-14,17,.935,.257],[231,48,-19,21,.803]])
 h.rest(.46)

 h.mark('落印')
 seal(h,174,833,59,'ink',-.036,'hemp-bark')
 return {...h.finish(),growth:tree.record}
}

function rock(line){
 const chisel=(p,w,k,wet,a)=>line(p,w,k,wet,a,.234,soot,black)
 line([[1486,1009,.05],[1557,875,.52],[1633,860,.65],[1696,953,.44],[1765,993,.009]],96,.219,.38,-43,.53,soot)
 chisel([[1168,1039,.32],[1221,993,.62],[1320,971,.35],[1448,871,.64],[1488,893,.27],[1529,920,.001]],93,.31,.246,-33)
 chisel([[1340,1024,.21],[1390,981,.65],[1468,943,.58],[1537,874,.51],[1631,839,.03]],109,.36,.204,34)
 chisel([[1488,1032,.61],[1550,992,.72],[1665,933,.45],[1692,909,.015]],93,.345,.294,29)
 chisel([[1704,1041,.62],[1644,947,.59],[1625,889,.28],[1577,861,.01]],124,.29,.293,-33)
 chisel([[1275,992,.04],[1326,975,.56],[1436,883,.46],[1472,891,.34],[1488,938,.02]],25,.71,.177,28)
 chisel([[1324,973,.29],[1382,933,.38],[1424,916,.24],[1447,907,.51],[1477,920,.001]],27,.68,.157,40)
 chisel([[1428,1001,.02],[1518,900,.72],[1607,839,.62],[1667,844,.37],[1683,925,.02]],46,.82,.156,28)
 chisel([[1490,1032,.04],[1540,947,.44],[1620,864,.62],[1599,931,.19],[1662,987,.002]],43,.56,.149,42)
 chisel([[1674,911,.12],[1702,936,.78],[1736,967,.54],[1796,985,.06]],41,.82,.187,17)
 chisel([[1188,1014,.13],[1319,985,.51],[1398,984,.23],[1453,1019,.002]],18,.66,.174,-14)
 for(const [x,y,n] of [[1484,913,6],[1341,970,5],[1619,858,4],[1566,922,3]]){
  for(let i=0;i<n;i++){
   const u=x+(i-n*.5)*13+2*Math.cos(y+i),v=y-i*5+6*Math.sin(i+5)
   line([[u-6,v-1,.003],[u,v-3,.78],[u+5,v,.53],[u+8,v+1,.001]],10+3*Math.sin(i*6.9+x),.967,.218,3,.065,black)
  }
 }
 for(const [x,y,dx,dy] of [[1340,966,-53,-146],[1334,965,-106,-121],[1349,959,-155,-43],[1544,894,-10,-97],
  [1538,892,56,-80],[1655,879,72,-127],[1662,884,97,-79],[1668,893,96,-29]]){
  line([[x,y,.04],[x+.24*dx,y+.49*dy,.68],[x+.7*dx,y+.968*dy,.24],[x+dx,y+dy,.001]],10,.69,.257,-6,.143)
 }
}
