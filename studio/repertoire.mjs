import * as classic from './scores.mjs'
import {scroll} from './scrolls.mjs'
import {spring} from './spring.mjs'
import {shanju} from './shanju.mjs'
export {sheets,grain} from './scores.mjs'
export const titles=[...classic.titles.slice(0,2),'金笺 · 春信','行书 · 天朗氣清']
export const labels=['破墨','劲竹','春信','横书']
export const captions=['远岫 · 水破浓墨','劲竹 · 枯笔铺毫','春信 · 红梅双雀','天朗氣清 · 行书横幅']
export function score(id,square=false){
 if(!Number.isInteger(id)||id<0||id>3)throw RangeError('demo')
 if(square)return classic.score(id)
 return id<2?scroll(id):id===2?spring():shanju()
}
export function catalogue(square=false){
 return square?{titles:classic.titles,labels:['破墨','劲竹','落印','永字'],captions:classic.titles}:
  {titles,labels,captions}
}
