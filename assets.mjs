import {cpSync,readFileSync,mkdirSync,writeFileSync} from 'node:fs'
const dir='public/local/'
mkdirSync(dir,{recursive:true})
for(const name of ['standard_fonts','cmaps'])cpSync('node_modules/pdfjs-dist/'+name,dir+name,{recursive:true})
const words=new Map()
for(const part of ['noun','verb','adj','adv']){
 for(const line of readFileSync('node_modules/wordnet-db/dict/data.'+part,'utf8').split('\n')){
 if(!/^\d/.test(line))continue
 const [data,def]=line.split('|'),pieces=data.split(' ')
 for(let i=0;i<parseInt(pieces[3],16);i++){
 const w=pieces[4+i*2].toLowerCase().split('(')[0].replaceAll('_',' ')
 const key=w.slice(0,2).replace(/[^a-z]/g,'_')
 if(!words.has(key))words.set(key,Object.create(null))
 const bucket=words.get(key)
 ;(bucket[w]??=[]).push(part+' · '+def.trim())
 }
 }
}
for(const [key,value] of words)writeFileSync(dir+key+'.json',JSON.stringify(value))
cpSync('node_modules/wordnet-db/LICENSE',dir+'wordnet.txt')
