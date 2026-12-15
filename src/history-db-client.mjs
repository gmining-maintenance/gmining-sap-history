// Dedicated client worker keeps Apache Arrow code generation outside the UI document.
import {projection} from './history-sql.mjs';
export async function openDatabase(rows,norm){
 const worker=new Worker(new URL('./history-db-worker.mjs',import.meta.url),{type:'module'});let id=0,closed=false;const pending=new Map();
 function fail(err){for(const p of pending.values()){clearTimeout(p.timer);p.reject(err)}pending.clear();closed=true;worker.terminate()}
 worker.onmessage=e=>{let m=e.data,p=pending.get(m.id);if(!p)return;pending.delete(m.id);clearTimeout(p.timer);m.ok?p.resolve(m.value):p.reject(Error(m.error))};
 worker.onerror=e=>fail(Error(e.message||'SQL worker failed'));worker.onmessageerror=()=>fail(Error('SQL worker message could not be decoded'));
 function call(method,args=[],timeout=60000){if(closed)return Promise.reject(Error('SQL worker closed'));return new Promise((resolve,reject)=>{let n=++id,timer=setTimeout(()=>fail(Error('SQL worker timeout: '+method)),timeout);pending.set(n,{resolve,reject,timer});worker.postMessage({id:n,method,args})})}
 try{await call('init',[projection(rows,norm)],120000);return {select:filters=>call('select',[filters]),pivot:(filters,dim,metric)=>call('pivot',[filters,dim,metric]),updateReview:(index,row)=>call('updateReview',[index,Object.fromEntries(['nature','system','component','symptom','intervention','confidence'].map(k=>[k,row[k]]))]),async close(){if(closed)return;try{await call('close',[],3000)}finally{fail(Error('SQL worker closed'))}}}}catch(e){fail(e);throw e}
}
