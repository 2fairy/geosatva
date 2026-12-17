import {retryAsset,TransientAssetError} from './asset-retry.js';

let ready;
function library(){
 if(window.jspdf)return window.jspdf.jsPDF;
 return new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src=new URL('../node_modules/jspdf/dist/jspdf.umd.min.js',import.meta.url);
  script.onload=()=>window.jspdf?.jsPDF?resolve(window.jspdf.jsPDF):reject(new Error('Invalid jsPDF'));
  script.onerror=()=>{script.remove();reject(new TransientAssetError('jsPDF unavailable'))};
  document.head.append(script);
 });
}
async function fontData(url){
 const r=await fetch(url);
 if(!r.ok){
  const message='DejaVuSans.ttf · HTTP '+r.status;
  if(r.status>=500||r.status===408)throw new TransientAssetError(message);
  throw new Error(message);
 }
 const bytes=new Uint8Array(await r.arrayBuffer());
 let text='';
 for(let i=0;i<bytes.length;i+=16000)text+=String.fromCharCode(...bytes.subarray(i,i+16000));
 return btoa(text);
}
async function load(){
 const url=new URL('../assets/DejaVuSans.ttf',import.meta.url);
 if(typeof window==='undefined'){
  const {readFile}=await import('node:fs/promises');
  const {jsPDF}=await import('jspdf');
  return [jsPDF,(await readFile(url)).toString('base64')];
 }
 return Promise.all([retryAsset(library),retryAsset(()=>fontData(url))]);
}
export function pdfTools(){
 return ready??=load().catch(error=>{ready=null;throw error});
}
