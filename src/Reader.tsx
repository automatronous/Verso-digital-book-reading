import {useParams,Link} from 'react-router-dom'
import {useEffect,useRef,useState} from 'react'
import {db,original,initial} from './db'
import {report} from './main'
import type {ReaderEngine,Passage} from './engines/types'
import type {Book,Position,Settings} from './model'
export default function Reader(){
 const {id}=useParams()
 const host=useRef<HTMLDivElement>(null)
 const [engine,set]=useState<ReaderEngine>(),[position,move]=useState<Position>(),[book,load]=useState<Book>(),[settings,style]=useState<Settings>(initial.settings),[passage,select]=useState<Passage|null>(null)
 useEffect(()=>{
 const ac=new AbortController()
 let reader:ReaderEngine|undefined
 let pending:Position|undefined,timer:number
 function save(){if(pending&&id){void db.books.update(id,{pos:pending,last:Date.now()});pending=undefined}}
 window.addEventListener('pagehide',save,{signal:ac.signal})
 async function start(){
 const b=await db.books.get(id!)
 if(!b)throw Error('Book unavailable')
 const prefs=b.prefs??(await db.prefs.get('global'))?.settings??initial.settings
 load(b);style(prefs)
 const file=await original(b.hash)
 const adapter=b.format==='EPUB'?await import('./engines/flow'):await import('./engines/pages')
 if(ac.signal.aborted)return
 reader=await adapter.open({file,host:host.current!,position:b.pos,settings:prefs,signal:ac.signal,select,error:report,move(p){if(ac.signal.aborted)return;move(p);pending=p;clearTimeout(timer);timer=window.setTimeout(save,200)},key:()=>{},tap:()=>{},active:()=>{}})
 if(ac.signal.aborted)return reader.close()
 set(reader)
 await db.books.update(b.id,{last:Date.now(),status:b.status==='Unread'?'Reading':b.status})
 }
 void start().catch(report)
 return ()=>{ac.abort();clearTimeout(timer);save();reader?.close()}
 },[id])
 return <main className="reader"><header><Link to="/">Library</Link> {book?.title} {settings.font} {passage?.text}</header><div className="viewport" ref={host}/><footer>{position?.chapter}<button onClick={()=>engine?.go(1)}>Second</button></footer></main>
}
