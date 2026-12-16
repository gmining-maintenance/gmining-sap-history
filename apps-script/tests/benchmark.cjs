/* Execução local opcional: node benchmark.cjs <IW38.json> <IW29.json> <MB24.json>.
 * Não versionar os arquivos de entrada nem resultado em detalhe. */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const c=vm.createContext({console});vm.runInContext(fs.readFileSync(path.join(__dirname,'../Engine.gs'),'utf8'),c);
const [orders,notes,res]=process.argv.slice(2).map(x=>JSON.parse(fs.readFileSync(x,'utf8')));
const start=Date.now(),out=c.HI.build({orders,notes,res},'2026-12-16T09:00:00');
console.log(JSON.stringify({seconds:(Date.now()-start)/1000,orders:out.FATO_OS.length,audit:out.AUDITORIA.map(r=>[r[1],r[2]]),nature:out.FATO_OS.reduce((a,r)=>(a[r[12]]=(a[r[12]]||0)+1,a),{}),system:out.FATO_OS.reduce((a,r)=>(a[r[13]]=(a[r[13]]||0)+1,a),{})},null,2));
