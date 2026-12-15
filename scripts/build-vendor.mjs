import {mkdir,copyFile,readdir,writeFile,readFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';
import {join} from 'node:path';
await mkdir('vendor',{recursive:true});
const copy=async(src,dst)=>{await copyFile(src,join('vendor',dst))};
await copy('node_modules/xlsx/dist/xlsx.full.min.js','xlsx.full.min.js');
await copy('node_modules/echarts/dist/echarts.min.js','echarts.min.js');
for(const f of ['duckdb-mvp.wasm','duckdb-browser-mvp.worker.js'])await copy('node_modules/@duckdb/duckdb-wasm/dist/'+f,f);
await build({entryPoints:['scripts/history-db-entry.mjs'],outfile:'vendor/duckdb.mjs',bundle:true,platform:'browser',format:'esm',target:'es2022',minify:true,legalComments:'eof'});
await build({entryPoints:['scripts/history-nlp-entry.mjs'],outfile:'vendor/nlp.js',bundle:true,platform:'browser',format:'iife',target:'es2022',minify:true,legalComments:'eof'});
const versions={};
for(const [pkg,license] of [['xlsx','LICENSE'],['echarts','LICENSE'],['@duckdb/duckdb-wasm','LICENSE'],['apache-arrow','LICENSE'],['fuse.js','LICENSE'],['snowball-stemmers','LICENSE']]){
  const root='node_modules/'+pkg;
  versions[pkg]=JSON.parse(await readFile(root+'/package.json','utf8')).version;
  for(const name of await readdir(root))if(/^(LICENSE|NOTICE|COPYING)(\.|$)/i.test(name)&&(await stat(root+'/'+name)).isFile())await copy(root+'/'+name,pkg.replace(/[@/]/g,'_')+'-'+name);
}
if(versions.xlsx!=='0.20.3'||versions.echarts!=='5.5.0'||versions['@duckdb/duckdb-wasm']!=='1.30.0'||versions['apache-arrow']!=='17.0.0'||versions['fuse.js']!=='7.1.0'||versions['snowball-stemmers']!=='0.6.0')throw Error('Versão inesperada de dependência');
const assets={};for(const f of await readdir('vendor'))if(f!=='manifest.json'){let b=await readFile('vendor/'+f);assets[f]={bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')}};
await writeFile('vendor/manifest.json',JSON.stringify({versions,assets},null,2)+'\n');
console.log('Dependências locais preparadas:',versions);
