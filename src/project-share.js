import {projectFile,readProject} from './project-file.js';

// Keep the fragment short enough to paste into a message. The separate
// expansion limit is enforced while reading, before parsing any JSON.
const urlLimit=4096,expandedLimit=64*1024,fileLimit=1024*1024;
const prefix='#project=v1.';
export const isProjectLink=hash=>/^#project(?:=|$)/.test(hash);
const invalid=()=>{throw new Error('Invalid shared project')};

// Isolation starts before decoding and lasts for the whole editor session,
// including malformed links, edits, undo and loading another file.
export function projectSession({hash,search}){
 const linkedCopy=isProjectLink(hash);
 return {
  linkedCopy,launch:new URLSearchParams(linkedCopy?'':search),
  state:linkedCopy?'copy':null,
  openFile(copy){if(copy||this.state)this.state='copy'},
  store(storage,key,stamp){if(!this.state)storage.setItem(key,stamp())}
 };
}

function checkData(value,depth=0){
 if(depth>16)invalid();
 if(typeof value==='number'&&!Number.isFinite(value))invalid();
 if(typeof value==='string'&&/[<>&\0]/.test(value))invalid();
 if(value&&typeof value==='object'){
  for(const key of Object.keys(value)){
   if(Object.hasOwn(Object.prototype,key)||key==='prototype'||/[<>&\0]/.test(key))invalid();
   checkData(value[key],depth+1);
  }
 }
}

// Use the editor's version checks, migration and normalisation for files
// and links alike. A shared JSON file carries no extra application state.
export function readProjectDocument(text){
 if(typeof text!=='string'||text.length>fileLimit)invalid();
 const saved=JSON.parse(text);
 checkData(saved);
 const nodes=saved?.c?.nodes;
 if(!Array.isArray(nodes)||!nodes.length||nodes.length>8)invalid();
 for(const p of nodes){
  if(!['w','l','h'].every(k=>Number.isFinite(p?.[k])))invalid();
  if(p.size!=null&&!Number.isFinite(p.size)||p.bays!=null&&!Number.isSafeInteger(p.bays))invalid();
 }
 const project=readProject(text);
 for(const p of project.c.nodes){
  if([p.w,p.l,p.h,p.depth,p.offset,p.shiftX,p.shiftZ].some(n=>Math.abs(n)>1000))invalid();
 }
 if(project.c.design!=null&&typeof project.c.design!=='string')invalid();
 const systems=project.c.glassBySystem;
 if(systems!=null&&(typeof systems!=='object'||Array.isArray(systems)||
    Object.keys(systems).some(key=>!['hexa','tria','zome'].includes(key))))invalid();
 for(const glass of [project.c.glazing,...Object.values(project.c.glassBySystem??{})]){
  if(glass==null)continue;
  if(typeof glass.layout!=='string'||!Array.isArray(glass.cells)||
     !glass.cells.every(v=>Number.isSafeInteger(v)||typeof v==='string'&&v.length<=128))invalid();
 }
 if(saved.active!=null&&saved.active!==project.active)invalid();
 return {project,copy:saved.copy===true};
}

function base64url(bytes){
 return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}

export async function createProjectShare(state,href){
 // Capture an immutable snapshot before compression yields to the editor.
 const record=JSON.parse(projectFile(state));
 const text=JSON.stringify(record);
 readProjectDocument(text);
 const raw=new TextEncoder().encode(text);
 const file=(reason='size')=>{
  const file=JSON.stringify({...record,copy:true});
  if(new Blob([file]).size>fileLimit)invalid();
  return {file,reason};
 };
 if(raw.length>expandedLimit)return file();
 const link=new URL('editor.html',href);
 if(!['http:','https:'].includes(link.protocol)||typeof CompressionStream!=='function'||
   typeof DecompressionStream!=='function')return file('browser');
 const stream=new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'));
 const packed=new Uint8Array(await new Response(stream).arrayBuffer());
 if(packed.length>urlLimit)return file();
 link.username=link.password='';
 link.hash=prefix+base64url(packed);
 return link.href.length>urlLimit?file():{url:link.href};
}

export async function readProjectLink(hash){
 if(hash.length>urlLimit||!hash.startsWith(prefix))invalid();
 const encoded=hash.slice(prefix.length);
 if(!/^[a-zA-Z0-9_-]+$/.test(encoded))invalid();
 const bytes=Uint8Array.from(atob(encoded.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
 if(base64url(bytes)!==encoded)invalid();
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
 const reader=stream.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let text='',size=0;
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.byteLength;
   if(size>expandedLimit)invalid();
   text+=decoder.decode(value,{stream:true});
  }
 }finally{
  await reader.cancel();
 }
 return readProjectDocument(text+decoder.decode()).project;
}
