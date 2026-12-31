import {ingest} from './importer.js';
self.onmessage=async ({data})=>{
 let percent=-1;
 try{
  const result=await ingest(data.file,n=>{if(percent!==n){percent=n;postMessage({percent})}});
  postMessage({result});
 }catch(e){postMessage({error:e.message})}
};
