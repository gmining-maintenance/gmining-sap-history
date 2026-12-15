import * as duckdb from '@duckdb/duckdb-wasm';
import {Table, vectorFromArray, Utf8, Float64, Int32} from 'apache-arrow';
import {buildWhere,projection,pivotQuery} from '../src/history-sql.mjs';
export {matchesFilter} from '../src/history-sql.mjs';
export async function openDatabase(rows,norm,baseURL=new URL('./',import.meta.url)){
  let worker,db,conn,stage='worker';
  const close=async()=>{try{if(conn)await conn.close()}finally{if(db)await db.terminate();else worker?.terminate()}};
  try{
    worker=new Worker(new URL('duckdb-browser-mvp.worker.js',baseURL));
    stage='client'; db=new duckdb.AsyncDuckDB(new duckdb.VoidLogger(),worker);
    stage='WASM'; await db.instantiate(new URL('duckdb-mvp.wasm',baseURL).href);
    stage='connect'; conn=await db.connect();
    // No extensions or user-provided SQL. Database is in-memory only.
    stage="extension policy"; await conn.query("SET autoinstall_known_extensions=false");
    await conn.query("SET autoload_known_extensions=false");
    stage='Arrow projection'; const p=projection(rows,norm),vectors={};
    for(const [k,a] of Object.entries(p))vectors[k]=vectorFromArray(a,k==='rid'?new Int32():k==='costReal'||k==='costPlan'?new Float64():new Utf8());
    stage='Arrow insert'; await conn.insertArrowTable(new Table(vectors),{name:'orders',create:true});
    const run=async(sql,params)=>{
      if(!params.length)return conn.query(sql);
      const stmt=await conn.prepare(sql);
      try{return await stmt.query(...params)}finally{await stmt.close()}
    };
    return {async select(filters){const {where,params}=buildWhere(filters);const result=await run('SELECT rid FROM orders'+where+' ORDER BY rid',params);return Array.from(result.getChild('rid'),Number)},
      async updateReview(index,row){const keys=['nature','system','component','symptom','intervention','confidence'];await run('UPDATE orders SET '+keys.map(k=>'"'+k+'" = ?').join(', ')+' WHERE rid = ?',[...keys.map(k=>row[k]||'Não informado'),index])},
      async pivot(filters,dim,metric){const {sql,params}=pivotQuery(filters,dim,metric),result=await run(sql,params);return Array.from(result,r=>({label:String(r.label),currency:r.currency==null?'':String(r.currency),value:r.value==null?null:Number(r.value),covered:r.covered==null?null:Number(r.covered)}))},close};
  }catch(err){try{await close()}catch{}throw new Error(stage+': '+(err?.message||String(err)))}
}
