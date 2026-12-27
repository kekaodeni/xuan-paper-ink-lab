// Run from the project root in a checkout or an extracted source archive.
// This audit is offline. The browser suite checks live URLs separately.
import {execFileSync} from 'node:child_process'
import {readFileSync, existsSync, readdirSync} from 'node:fs'
import {posix} from 'node:path'
import assert from 'node:assert/strict'

const skip = new Set(['.git','node_modules','test-results','playwright-report','coverage','.profile','artifacts'])
function* walk(dir='.') {
  for (const file of readdirSync(dir,{withFileTypes:true})) {
    const path=posix.join(dir,file.name)
    if (file.isDirectory()) {
      if (!skip.has(path)) yield* walk(path)
    } else yield path
  }
}
const files=new Set(existsSync('.git')
  ? execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{encoding:'utf8'})
    .split('\0').filter(Boolean)
  : walk())

const showcase=new Set([
  'cover.png','studio.png','lab.png','matrix.png','microscope.png','social.png','ink.gif',
  'hills.webp','grove.webp','spring.webp','shanju.webp'
].map(name=>'docs/showcase/'+name))
const faults=[]
let links=0, images=0

function validMedia(file,b) {
  if (file.endsWith('.png')) return b.toString('hex',0,8)==='89504e470d0a1a0a' &&
    b.toString('ascii',12,16)==='IHDR' && b.toString('ascii',b.length-8,b.length-4)==='IEND'
  if (file.endsWith('.gif')) return /^GIF8[79]a$/.test(b.toString('ascii',0,6)) && b.at(-1)===0x3b
  // The four full-resolution scrolls each have one lossless VP8L chunk.
  if (b.length<25 || b.toString('ascii',0,4)!=='RIFF' || b.readUInt32LE(4)!==b.length-8 ||
      b.toString('ascii',8,16)!=='WEBPVP8L' || b[20]!==0x2f) return false
  const size=b.readUInt32LE(16), header=b.readUInt32LE(21)
  return size+(size&1)+20===b.length && (header&16383)+1===3584 && ((header>>>14)&16383)+1===2048
}

function* references(file,src) {
  if (file.endsWith('.md')) {
    src=src.replace(/^\x60\x60\x60.*?^\x60\x60\x60/gms,'')
    for (const m of src.matchAll(/\]\((?:<([^>]+)>|([^\s)]+))(?:\s+["'][^\n]+?["'])?\)/g)) yield m[1]||m[2]
    for (const m of src.matchAll(/^\s*\[[^\]\n]+\]:\s+<?([^>\s]+)/gm)) yield m[1]
  }
  if (/\.(md|html)$/.test(file)) {
    for (const m of src.matchAll(/\b(?:src|href|poster)\s*=\s*(["'])(.*?)\1/gi)) yield m[2]
  }
  if (file.endsWith('.mjs')) {
    for (const m of src.matchAll(/(?:from\s*|import\s*\(?\s*)['"]([./][\w./-]+)['"]/g)) {
      // The standalone test serves the isolated engine under /ink/.
      yield file==='tests/standalone.mjs'?m[1].replace(/^\/ink\//,'/engine/'):m[1]
    }
  }
}

function hasHeading(target,fragment) {
  const src=readFileSync(target,'utf8')
  return [...src.matchAll(/^#{1,6}\s+(.+)$/gm)].some(m=>
    m[1].trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}_ -]/gu,'').replaceAll(' ','-')===fragment)
}

for (const file of files) {
  if (/(^|\/)(node_modules|\.env(?:\..+)?|\.profile|artifacts|coverage|\.DS_Store|review|test-results|playwright-report)(\/|$)|\.(mp4|webm|mov|avi|zip|7z|gz|raw|log|bak|tmp|pem|key)$/i.test(file)) faults.push(file)
  if (!existsSync(file)) { faults.push(file+' missing'); continue }
  const bytes=readFileSync(file)
  if (file.startsWith('docs/showcase/') || /\.(png|gif|wav|jpe?g|webp|mp3|ogg|flac|m4a|avif)$/i.test(file)) {
    if (!showcase.has(file)) faults.push(file+' unexpected media')
    else if (!validMedia(file,bytes)) faults.push(file+' invalid media')
    else images++
    continue
  }
  const src=bytes.toString()
  if (/(?:[A-Z]:[\\/](?:Users|Documents|chatgpt)[\\/]|QQ\d{8}-\d{6}|-----BEGIN (?:RSA |OPENSSH )?PRIVATE KEY-----|gh[pousr]_[a-zA-Z0-9]{30,}|github_pat_[a-zA-Z0-9_]{30,})/i.test(src)) faults.push(file+' private marker')
  for (const ref of references(file,src)) {
    if (/^(?:https?:|data:|mailto:|\/\/)/i.test(ref)) continue
    const path=decodeURIComponent(ref.split(/[?#]/)[0])
    const target=path?posix.normalize(path.startsWith('/')?path.slice(1):posix.join(posix.dirname(file),path)):file
    const fragment=decodeURIComponent(ref.split('#')[1]||'')
    const directory=!files.has(target)&&[...files].some(name=>name.startsWith(target.replace(/\/?$/,'/')))
    if (!(directory||files.has(target)) || (fragment && target.endsWith('.md') && !hasHeading(target,fragment))) {
      faults.push(file+' -> '+ref)
    }
    links++
  }
}
for (const path of ['README.md','README.zh-CN.md','engine/README.md','docs/release.md','docs/lanting.md',...showcase]) {
  if (!files.has(path)) faults.push(path+' missing')
}
const {scripts,dependencies={}}=JSON.parse(readFileSync('package.json','utf8'))
assert.equal(Object.keys(dependencies).length,0)
for (const [name,script] of Object.entries(scripts)) {
  for (const m of script.matchAll(/node ([^ ]+\.mjs)/g)) assert(files.has(m[1]),name+' -> '+m[1])
  for (const m of script.matchAll(/npm run ([a-z0-9:-]+)/g)) assert(Object.hasOwn(scripts,m[1]),name+' -> '+m[1])
}
assert.equal(readFileSync('LICENSE','utf8').trim(),readFileSync('engine/LICENSE','utf8').trim())
console.log({files:files.size,links,media:images,faults})
assert.deepEqual(faults,[])
assert.equal(images,showcase.size)
