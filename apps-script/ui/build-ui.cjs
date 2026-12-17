const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=n=>fs.readFileSync(path.join(root,n),'utf8');
const core=read('ui/session-core.js'),query=core.slice(core.indexOf('const dims='),core.indexOf('g.HISession='));
const fallback="(function(){const n=v=>String(v??'').trim().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();\n"+query+"\nglobalThis.HIQuery={select,related,group,materialTotals,missing};})();\n";
let html=read('ui/Index.template.html');
for(const [key,code] of Object.entries({__WORKER_CODE__:[read('Engine.gs'),core,read('ui/etl-worker.js')].join('\n'),__DB_CODE__:read('ui/sql-worker.js'),__CLIENT_CODE__:fallback+read('ui/chart-core.js')+'\n'+read('ui/chart-ui.js')+'\n'+read('ui/client.js')})){
 if(/<\/script/i.test(code))throw Error('Unsafe script terminator: '+key);html=html.replace(key,()=>code);
}
const dst=path.join(root,'Index.html');if(process.argv.includes('--check')){if(fs.readFileSync(dst,'utf8')!==html)throw Error('Index.html precisa ser regenerado')}else fs.writeFileSync(dst,html);
