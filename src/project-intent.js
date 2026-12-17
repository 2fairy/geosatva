// A copied example URL is always a preview. Starting a draft or fitting
// a room additionally needs the matching click in this tab, used only once.
export const draftKey='gran-composition-v1';
const intentKey='gran-catalogue-choice';
export function saveIntent(storage,href,action,now=Date.now()){
 try{storage.setItem(intentKey,JSON.stringify({href,action,time:now}))}catch{}
}

export function readIntent(storage,href,now=Date.now()){
 try{
  const raw=storage.getItem(intentKey);
  storage.removeItem(intentKey);
  const choice=JSON.parse(raw);
  if(choice?.href===href&&['fit','create'].includes(choice.action)&&
     now>=choice.time&&now-choice.time<90000)return choice.action;
 }catch{}
 return null;
}

export function beginDraft(storage,data){
 try{
  // Check again in the editor. Another tab may have saved a house since
  // the user opened the landing page. Even an unreadable draft is kept.
  if(storage.getItem(draftKey)!==null)return false;
  storage.setItem(draftKey,data);
  return true;
 }catch{return false}
}
