// A Blob module worker isolates DuckDB + Arrow from the Apps Script iframe.
// Static executable assets only; all data is passed through local postMessage.
const ASSET_ROOT='https://gmining-maintenance.github.io/gmining-sap-history/vendor/';
let handle,queue=Promise.resolve();
self.onmessage=e=>{queue=queue.then(async()=>{const {id,method,args=[]}=e.data;
 try{let value;if(method==='init'){const m=await import(ASSET_ROOT+'duckdb.mjs');if(!m.openEcosystemDatabase)throw Error('Bundle do ecossistema ainda não publicado');handle=await m.openEcosystemDatabase(args[0],new URL(ASSET_ROOT));value=true}
 else if(handle&&['select','pivot','close'].includes(method))value=await handle[method](...args);
 else throw Error('Método SQL indisponível');self.postMessage({id,value,ok:true})}
 catch(e){self.postMessage({id,ok:false,error:e.message||String(e)})}})};
