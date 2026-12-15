import {openProjectedDatabase} from '../vendor/duckdb.mjs';
let handle=null;
const methods=new Set(['select','pivot','updateReview','close']);
let queue=Promise.resolve();
async function dispatch(e){const {id,method,args}=e.data||{};try{let value;if(method==='init'){if(handle)await handle.close();handle=await openProjectedDatabase(args[0]);value=true}else if(methods.has(method)&&handle){value=await handle[method](...args);if(method==='close')handle=null}else throw Error('SQL worker method unavailable');self.postMessage({id,ok:true,value})}catch(err){self.postMessage({id,ok:false,error:err?.message||String(err)})}}
self.onmessage=e=>{queue=queue.then(()=>dispatch(e))};
