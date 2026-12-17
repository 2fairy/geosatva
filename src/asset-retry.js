// Only retry a read. Never repeat a calculation, download or project edit.
export class TransientAssetError extends Error {}

export async function retryAsset(load,pause=()=>new Promise(resolve=>setTimeout(resolve,350))){
 try{return await load()}
 catch(error){
  const network=error instanceof TypeError&&
   /failed to fetch|networkerror|load failed|loading dynamically imported module|importing a module script failed/i.test(error.message);
  if(!network&&!(error instanceof TransientAssetError))throw error;
  await pause();
  return load();
 }
}
