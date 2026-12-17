import {envelopeQueries} from './room-envelope.js';
import {profiles,publishedProfile} from './space-contours.js';
import {place,blocksStrip,annexToMain} from './space-duo.js';

// Only these small records carry closures. Leave the large data graph
// intact for postMessage's single structured clone, including aliases
// between variants, furniture, circulation data and window sets.
function without(record,...keys){
 const copy={...record};
 for(const key of keys)delete copy[key];
 return copy;
}

export function packStudy(plan){
 const data={...plan};
 if(plan.shell)data.shell=without(plan.shell,'world','local','inside','ceiling');
 if(plan.bands?.profile)data.bands={...plan.bands,profile:publishedProfile(plan.bands)};
 if(plan.link)data.link=without(plan.link,'blocks');
 if(plan.annex)data.annex=packStudy(plan.annex);
 if(plan.annexTransform)data.annexTransform=without(plan.annexTransform,'toMain');
 return data;
}

export function restoreStudy(data){
 const plan={...data};
 if(data.shell)plan.shell={...data.shell,...envelopeQueries(data.shell)};
 if(data.bands?.profile)plan.bands={...data.bands,profile:profiles(plan.shell,data.bands.profile)};
 if(data.link)plan.link={...data.link,blocks:blocksStrip(data.link.strip)};
 if(data.annex)plan.annex=restoreStudy(data.annex);
 if(data.annexTransform){
  const [a,b]=plan.pair.rooms;
  place(plan.shell,a.origin);place(plan.annex.shell,b.origin);
  plan.annexTransform={...data.annexTransform,toMain:annexToMain(plan,plan.annex.shell)};
 }
 return plan;
}
