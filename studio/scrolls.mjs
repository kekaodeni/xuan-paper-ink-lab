import {hills} from './hills.mjs'
import {grove} from './grove.mjs'

// Both scores are authored directly in the 1792 × 1024 paper space.
export function scroll(id){
 if(id===0)return hills()
 if(id===1)return grove()
 throw RangeError('scroll')
}
