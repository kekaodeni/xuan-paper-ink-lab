export const papers={
 'raw-xuan':     {name:'安徽生宣',sizing:.018,count:32768,length:1,width:1},
 'half-sized':   {name:'半生熟宣',sizing:.39,count:35600,length:.93,width:1.08},
 'sized-alum':   {name:'明矾熟宣',sizing:.982,count:39000,length:.82,width:1.13},
 'hemp-bark':    {name:'古法麻皮纸',sizing:.035,count:20900,length:1.54,width:1.26},
 'gold-flecked': {name:'洒金宣',sizing:.018,count:32768,length:1,width:1}
}
// Relative optical depth per unit pigment mass, in linear RGB.
export const pigments={
 'pine-soot':{name:'松烟',K:[3.5,3.15,2.82],S:[.043,.058,.078],size:.17},
 'oil-soot':{name:'油烟',K:[6.2,6.5,6.9],S:[.018,.014,.012],size:.34},
 indigo:{name:'花青',K:[3.15,2.02,1.42],S:[.076,.166,.24],size:.07},
 ochre:{name:'赭石',K:[.68,1.94,2.97],S:[.67,.31,.185],size:.72,climb:.42},
 cinnabar:{name:'朱砂',K:[.37,2.28,3.33],S:[1.01,.175,.12],size:1}
}
