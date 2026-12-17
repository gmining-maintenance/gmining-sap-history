/* Entrypoint concatenated after Engine.gs and session-core.js. */
const ASSET_ROOT='https://gmining-maintenance.github.io/gmining-sap-history/vendor/';
let xlsxReady=false;
function progress(message){self.postMessage({type:'progress',message})}
async function loadFile(file,role){
 if(/\.(csv|tsv)$/i.test(file.name))return HISession.csv(await file.text());
 if(!xlsxReady){importScripts(ASSET_ROOT+'xlsx.full.min.js');xlsxReady=true}
 const wb=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:false,dense:true});
 let matches=[];
 for(const sheet of wb.SheetNames){
  const matrix=XLSX.utils.sheet_to_json(wb.Sheets[sheet],{header:1,raw:true,defval:'',blankrows:true});
  if(HISession.align(matrix.slice(0,30),role))matches.push({sheet,matrix})
 }
 if(matches.length!==1)throw Error(file.name+': '+(matches.length?'mais de uma aba compatível. Exporte uma única aba.':'nenhuma aba compatível com '+role));
 return matches[0].matrix;
}
self.onmessage=async e=>{if(e.data?.type!=='load')return;
 try{
  const {input,files,origins,asOf}=e.data;
  for(const role of ['orders','notes','res'])if(files[role]){progress('Lendo '+files[role].name+'…');input[role]=await loadFile(files[role],role)}
  progress('Normalizando OS, notas e reservas; cruzando PM, Componentes e SOS…');
  const start=performance.now(),data=HISession.build(input,origins,asOf);
  progress('Criando projeções analíticas…');const projection=HISession.project(data);
  self.postMessage({type:'done',data,projection,elapsed:performance.now()-start});
 }catch(e){self.postMessage({type:'error',message:e.message||String(e)})}
};
