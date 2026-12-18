import {getDocument,GlobalWorkerOptions,type PDFDocumentProxy} from 'pdfjs-dist'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
GlobalWorkerOptions.workerSrc=worker
export async function pdf(file:Blob){
 const url=URL.createObjectURL(file)
 const task=getDocument({url,enableXfa:false,useWasm:false,maxImageSize:32000000,cMapUrl:location.origin+'/local/cmaps/',cMapPacked:true,standardFontDataUrl:location.origin+'/local/standard_fonts/'})
 task.onPassword=(update:(s:string)=>void)=>{const password=prompt('PDF password (never saved)');if(password===null)void task.destroy();else update(password)}
 const close=()=>{URL.revokeObjectURL(url);void task.destroy()}
 try{return {doc:await task.promise,close}}catch(e){close();throw e}
}
export async function thumbnail(doc:PDFDocumentProxy,index=0){
 const page=await doc.getPage(index+1)
 const viewport=page.getViewport({scale:320/page.getViewport({scale:1}).width})
 const canvas=document.createElement('canvas')
 canvas.width=320;canvas.height=Math.min(700,viewport.height)
 await page.render({canvas,viewport}).promise
 return new Promise<Blob|null>(r=>canvas.toBlob(r,'image/jpeg',.85))
}
