import {execFileSync} from 'node:child_process'
import {readFileSync,existsSync,readdirSync} from 'node:fs'
import {posix} from 'node:path'
import assert from 'node:assert/strict'
const checkout=existsSync('.git')
function* walk(dir='.') {
 for(const file of readdirSync(dir,{withFileTypes:true})){
  const path=posix.join(dir,file.name)
  if(file.isDirectory()){
   if(!['node_modules','test-results','.git'].includes(path))yield* walk(path)
  }else yield path
 }
}
const list=checkout
 ?execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{encoding:'utf8'}).split('\0').filter(Boolean)
 :[...walk()]
const files=new Set(list)
let links=0,images=0
const faults=[]
for(const file of files){
 if(/(^|\/)(node_modules|\.env|\.profile|artifacts|coverage|\.DS_Store)(\/|$)|\.(mp4|webm|mov|avi|zip|7z|raw|log|bak|tmp|pem|key)$/i.test(file))faults.push(file)
 if(/\.(png|gif|wav|jpe?g|webp|mp3|ogg)$/i.test(file)&&!/^docs\/showcase\/((cover|matrix|microscope|studio|lab)\.png|ink\.gif)$/.test(file))faults.push(file)
 const bytes=readFileSync(file)
 if(/\.(gif|png|wav)$/.test(file)){
  const sig={png:'89504e470d0a1a0a',gif:'47494638',wav:'52494646'}[file.split('.').pop()]
  if(!bytes.toString('hex',0,sig.length/2).startsWith(sig))faults.push(file)
  images++
  continue
 }
 const src=bytes.toString()
 if(/(?:[A-Z]:[\\/](?:Users|Documents|chatgpt)[\\/]|QQ\d{8}-\d{6}|-----BEGIN (?:RSA |OPENSSH )?PRIVATE KEY-----|gh[pousr]_[a-zA-Z0-9]{30,}|github_pat_[a-zA-Z0-9_]{30,})/i.test(src))faults.push(file+' private marker')
 const refs=[]
 if(file.endsWith('.md'))for(const m of src.matchAll(/\]\(([^)\s]+)\)/g))refs.push(m[1])
 if(file.endsWith('.html'))for(const m of src.matchAll(/(?:src|href)="([^"]+)"/g))refs.push(m[1])
 if(file.endsWith('.mjs'))for(const m of src.matchAll(/(?:from\s*|import\()['"]([./][\w./-]+)['"]/g)){
  refs.push(m[1].replace(/^\/ink\//,'/engine/'))
 }
 for(const ref of refs){
  if(/^(?:https?:|data:|#)/i.test(ref))continue
  const path=decodeURIComponent(ref.split(/[?#]/)[0])
  const target=posix.normalize(path.startsWith('/')?path.slice(1):posix.join(posix.dirname(file),path))
  const directory=target.endsWith('/')&&[...files].some(name=>name.startsWith(target))
  if(!directory&&!files.has(target))faults.push(file+' -> '+ref)
  links++
 }
}
const {scripts,dependencies={}}=JSON.parse(readFileSync('package.json','utf8'))
assert.equal(Object.keys(dependencies).length,0)
for(const [name,script] of Object.entries(scripts)){
 for(const m of script.matchAll(/node ([^ ]+\.mjs)/g))assert(files.has(m[1]),name+' -> '+m[1])
 for(const m of script.matchAll(/npm run ([a-z:-]+)/g))assert(Object.hasOwn(scripts,m[1]),name+' -> '+m[1])
}
assert.equal(images,6)
assert.equal(readFileSync('LICENSE','utf8').trim(),readFileSync('engine/LICENSE','utf8').trim())
assert.deepEqual(faults,[])
console.log({files:files.size,links,media:images,faults})
