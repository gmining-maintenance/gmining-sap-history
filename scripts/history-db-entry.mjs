import * as duckdb from '@duckdb/duckdb-wasm';
import {Table, vectorFromArray, Utf8, Float64, Int32} from 'apache-arrow';
import {buildWhere,pivotQuery} from '../src/history-sql.mjs';
export {matchesFilter} from '../src/history-sql.mjs';
export async function openProjectedDatabase(p,baseURL=new URL('./',import.meta.url)){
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
    stage='Arrow projection'; const vectors={};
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

// Apps Script HTML-service iframe: use an origin-local Blob worker to import the
// fixed public engine asset. No operational rows are sent to the asset host.
const ecosDims=['family','assetFamily','fleet','fleetComp','tag','criticality','system','component','nature','type','stage','confidence','currency'];
export async function openEcosystemDatabase(p,baseURL=new URL('./',import.meta.url)){
  let worker,db,conn,blobURL;
  const close=async()=>{try{if(conn)await conn.close()}finally{if(db)await db.terminate();else worker?.terminate();if(blobURL)URL.revokeObjectURL(blobURL)}};
  try{
    const workerURL=new URL('duckdb-browser-mvp.worker.js',baseURL).href;
    blobURL=URL.createObjectURL(new Blob(['importScripts('+JSON.stringify(workerURL)+');'],{type:'text/javascript'}));
    worker=new Worker(blobURL);db=new duckdb.AsyncDuckDB(new duckdb.VoidLogger(),worker);
    await db.instantiate(new URL('duckdb-mvp.wasm',baseURL).href);conn=await db.connect();
    await conn.query('SET autoinstall_known_extensions=false');
    await conn.query('SET autoload_known_extensions=false');
    const contracts={orders:{rid:'i',id:'s',date:'s',search:'s',costReal:'f',costPlan:'f',...Object.fromEntries(ecosDims.map(x=>[x,'s']))},reservations:{rid:'i',order_id:'s'},notes:{rid:'i',id:'s'},links:{order_id:'s',note_id:'s'}};
    const types={i:()=>new Int32(),s:()=>new Utf8(),f:()=>new Float64()};
    for(const [name,fields] of Object.entries(contracts)){
      const table=p[name]||{},size=Object.values(table)[0]?.length||0;
      if(Object.keys(fields).some(k=>!table[k]||table[k].length!==size))throw Error('Projeção SQL inválida: '+name);
      if(size===0){const sqlType={i:'INTEGER',s:'VARCHAR',f:'DOUBLE'};await conn.query('CREATE TABLE '+name+' ('+Object.entries(fields).map(([k,t])=>'"'+k+'" '+sqlType[t]).join(', ')+')');continue}
      const vectors=Object.fromEntries(Object.entries(fields).map(([k,t])=>[k,vectorFromArray(table[k],types[t]())]));
      await conn.insertArrowTable(new Table(vectors),{name,create:true});
    }
    const run=async(sql,params=[])=>{if(!params.length)return conn.query(sql);const st=await conn.prepare(sql);try{return await st.query(...params)}finally{await st.close()}};
    function filter(f={}){
      const where=[],params=[];const add=(s,v)=>{where.push(s);params.push(v)};
      if(f.from)add('"date" <> \'\' AND "date" >= ?',String(f.from));
      if(f.to)add('"date" <> \'\' AND "date" <= ?',String(f.to));
      if(f.q)add('contains(search, ?)',String(f.q));
      for(const k of ecosDims)if(f[k])add('"'+k+'" = ?',String(f[k]));
      return {sql:'SELECT rid,id FROM orders'+(where.length?' WHERE '+where.join(' AND '):''),params}
    }
    const rid=async(sql,params)=>Array.from((await run(sql,params)).getChild('rid'),Number);
    return {
      async select(f={},scope='linked'){
        if(!['linked','all','unlinked'].includes(scope))throw Error('Escopo inválido');
        const {sql,params}=filter(f),ids=await rid(sql+' ORDER BY rid',params);
        if(scope==='all')return {ids,res:await rid('SELECT rid FROM reservations ORDER BY rid',[]),notes:await rid('SELECT rid FROM notes ORDER BY rid',[])};
        if(scope==='unlinked')return {ids,res:await rid('SELECT r.rid FROM reservations r WHERE NOT EXISTS(SELECT 1 FROM orders o WHERE o.id=r.order_id) ORDER BY r.rid',[]),notes:await rid('SELECT n.rid FROM notes n WHERE NOT EXISTS(SELECT 1 FROM links l WHERE l.note_id=n.id) ORDER BY n.rid',[])};
        return {ids,res:await rid('WITH picked AS ('+sql+') SELECT r.rid FROM reservations r WHERE EXISTS(SELECT 1 FROM picked p WHERE p.id=r.order_id) ORDER BY r.rid',params),notes:await rid('WITH picked AS ('+sql+') SELECT n.rid FROM notes n WHERE EXISTS(SELECT 1 FROM links l JOIN picked p ON l.order_id=p.id WHERE l.note_id=n.id) ORDER BY n.rid',params)};
      },
      async pivot(f={},dimension='system',metric='count'){
        if(!ecosDims.includes(dimension)||!['count','costReal','costPlan'].includes(metric))throw Error('Consulta inválida');
        const {sql,params}=filter(f),d='"'+dimension+'"',cost=metric!=='count',m=cost?'sum("'+metric+'")':'count(*)',extra=cost?', o.currency AS currency':'',group=cost?', o.currency':'';
        const q='WITH picked AS ('+sql+') SELECT o.'+d+' AS label'+extra+', '+m+' AS value, '+(cost?'count(o."'+metric+'")':'count(*)')+' AS covered FROM orders o JOIN picked p USING(rid) GROUP BY o.'+d+group+' HAVING '+(cost?'count(o."'+metric+'")':'count(*)')+' > 0 ORDER BY value DESC NULLS LAST, label';
        return Array.from(await run(q,params),r=>({label:String(r.label),currency:r.currency==null?'':String(r.currency),value:r.value==null?null:Number(r.value),covered:Number(r.covered)}));
      },close
    };
  }catch(e){try{await close()}catch{}throw e}
}
