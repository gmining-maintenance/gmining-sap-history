import {readFileSync} from 'node:fs';import vm from 'node:vm';import {performance} from 'node:perf_hooks';
const ctx={};vm.createContext(ctx);vm.runInContext(readFileSync(new URL('../src/history-analytics.js',import.meta.url),'utf8'),ctx);const E=ctx.SAPAnalytics;
const sizes=process.argv.slice(2).map(Number);if(!sizes.length)sizes.push(10000,50000,100000,500000);
const header=['Ordem','Texto breve','Tipo de ordem','Tipo atividad.manut.','Data de entrada','Equipamento','Custos tot.reais','Total real','Custos totais plan.','Status do sistema'];
console.log('Synthetic ETL benchmark — Node (not browser or DuckDB)');
for(let n of sizes){if(!Number.isInteger(n)||n<1||n>500000)throw Error('Invalid size');global.gc?.();let startHeap=process.memoryUsage().heapUsed;
 let matrix=[header];for(let i=1;i<=n;i++)matrix.push([String(i),'Vazamento freio','PM01','001',46000+i%30,'DEMO-'+(i%100),10,10,15,'LIB']);
 let start=performance.now(),b=E.read(matrix,'synthetic');let parsed=performance.now();let data=E.merge([b]);let merged=performance.now();
 let filt=data.rows.filter(r=>r.system==='Freios'&&r.stage==='Liberada');E.group(filt,'asset','costReal');let end=performance.now();
 if(data.rows.length!==n||filt.length!==n)throw Error('Benchmark result mismatch');
 console.log(JSON.stringify({rows:n,parseMs:Math.round(parsed-start),dedupMs:Math.round(merged-parsed),filterGroupMs:Math.round(end-merged),heapDeltaMiB:Math.round((process.memoryUsage().heapUsed-startHeap)/1048576)}));
 matrix=null;b=null;data=null;filt=null;global.gc?.();
}
