/* Workstation session model. Run in the browser worker or local test VM.
 * No storage, network, or operational records in this file. */
(function(g){
'use strict';
const A=g.SAPAnalytics,R=g.SAPRelations,H=g.HI||HI,n=A.norm,str=v=>String(v??'').trim(),key=R.key;
const ORDER_H=['Ordem','Nota','Campo de ordenação','Equipamento','Texto breve','Tipo de ordem','Tipo atividad.manut.','Data de entrada','Data de conclusão','Status do sistema','Custos tot.reais','Local de instalação','Denominação do loc.instalação','Denominação do conjunto','Plano de manutenção','Denominação do objeto técnico','Moeda','Custos totais plan.','Centro de trabalho','Prioridade','Status usuário','Início programado','Data de modif.mestre ordens'];
const NOTE_H=['Nota','Ordem','Campo de ordenação','Equipamento','Descrição','Tipo de nota','Data da nota','Status do sistema','Local de instalação','Denominação do conjunto','Status usuário','Prioridade','Denominação do objeto técnico','Modificado em','Denominação do loc.instalação'];
const RES_H=['Nº reserva','Item da reserva','Ordem','Material','Texto breve material','Unid.medida básica','Qtd.necessária','Quantidade diferença','Quantidade reduzida','Item foi eliminado','Com registro final','Permitido movimento','Data da necessidade','Qtd. UM registro'];
const alias={
 orders:{'Ordem':['ordem_sap','Nº ordem','Número da ordem'],'Nota':['nota_sap'],'Campo de ordenação':['tag'],'Equipamento':['equipamento_sap'],'Texto breve':['texto_breve','Texto breve da ordem'],'Tipo de ordem':['tipo_ordem'],'Tipo atividad.manut.':['Tipo de atividade de manutenção','atividade'],'Data de entrada':['Criado em','Data-base do início','data_base_inicio'],'Data de conclusão':['data_conclusao'],'Status do sistema':['status_sistema'],'Custos tot.reais':['custos_reais','Total real','Custos totais reais'],'Local de instalação':['local_instalacao'],'Denominação do objeto técnico':['objeto_tecnico'],'Denominação do conjunto':['Conjunto'],'Moeda':['Moeda da ordem','Moeda do objeto'],'Custos totais plan.':['Total planejado','Custos totais planejados'],'Centro de trabalho':['CenTrabalho princ.'],'Início programado':['Data-base do início']},
 notes:{'Nota':['nota_sap','Nº nota'],'Ordem':['ordem_sap'],'Descrição':['descricao_nota','Texto breve'],'Data da nota':['data_nota','Criado em'],'Denominação do objeto técnico':['objeto_tecnico'],'Status do sistema':['status_sistema'],'Campo de ordenação':['tag'],'Denominação do conjunto':['Conjunto']},
 res:{'Nº reserva':['Número da reserva','Reserva'],'Item da reserva':['Item reserva','Nº item','Posição da reserva','RSPOS'],'Texto breve material':['Descrição material'],'Unid.medida básica':['Unidade de medida básica'],'Qtd.necessária':['Quantidade necessária'],'Quantidade diferença':['Qtd.diferença'],'Qtd. UM registro':['Quantidade UM registro']}
};
// Use the shared identity aliases even when importing a fallback sheet in snake_case.
const identityColumns={'Campo de ordenação':'sort','Equipamento':'equipment','Denominação do objeto técnico':'object','Local de instalação':'fl','Denominação do loc.instalação':'flLabel'};
for(const role of ['orders','notes'])for(const [h,k] of Object.entries(identityColumns))alias[role][h]=A.fields[k].filter(x=>n(x)!==n(h));
const headers={orders:ORDER_H,notes:NOTE_H,res:RES_H},required={orders:['Ordem','Texto breve','Tipo de ordem'],notes:['Nota','Ordem','Descrição'],res:['Nº reserva','Ordem','Material','Qtd.necessária','Quantidade diferença','Quantidade reduzida']};
function align(matrix,role){
 const hh=headers[role];if(!hh)throw Error('Fonte inválida');
 for(let i=0;i<Math.min(30,matrix?.length||0);i++){
  const h=(matrix[i]||[]).map(n),idx=hh.map(x=>[x,...(alias[role][x]||[])].map(n).map(k=>h.indexOf(k)).filter(k=>k>=0));
  if(!required[role].every(x=>idx[hh.indexOf(x)].length))continue;
  const get=(r,ix)=>ix.map(k=>r[k]).find(v=>v!==undefined&&v!==null&&str(v)!=='')??'';
  const projected=[hh,...matrix.slice(i+1).filter(r=>r?.some(v=>str(v)!=='')).map(r=>idx.map((ix,j)=>role!=='res'&&Object.hasOwn(identityColumns,hh[j])?A.identityValue(ix.map(k=>r[k])):get(r,ix)))];
  const present=hh.filter((_,j)=>idx[j].length), audit={header:i+1,rows:projected.length-1,missing:hh.filter(x=>!present.includes(x))};
  // A falta de colunas de flags não deve se transformar em flag negativa.
  // O classificador de relações recebe o cabeçalho real, não a coluna vazia fabricada.
  if(role==='res'){const keep=hh.map((x,j)=>present.includes(x)?j:-1).filter(j=>j>=0);return {matrix:projected.map(r=>keep.map(j=>r[j])),audit}}
  return {matrix:projected,audit};
 }
 return null;
}
function csv(text){
 // RFC 4180-ish: handles escaped quotes, delimiters and embedded newlines.
 text=text.replace(/^\uFEFF/,'');let delim=',',sample=text.split(/\r?\n/).find(x=>x.trim())||'';
 const count=d=>{let q=false,c=0;for(let i=0;i<sample.length;i++){if(sample[i]==='"')q=!q;else if(!q&&sample[i]===d)c++}return c};
 if(count(';')>count(','))delim=';';if(count('\t')>count(delim))delim='\t';
 let rows=[],row=[],value='',q=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(q&&text[i+1]==='"'){value+='"';i++}else q=!q}else if(!q&&c===delim){row.push(value);value=''}else if(!q&&(c==='\n'||c==='\r')){if(c==='\r'&&text[i+1]==='\n')i++;row.push(value);rows.push(row);row=[];value=''}else value+=c}
 if(q)throw Error('CSV contém aspas não fechadas.');if(value||row.length){row.push(value);rows.push(row)}return rows;
}
function build(input,origins={},asOf=new Date().toISOString()){
 const aligned={},sourceAudit=[],warnings=[];
 for(const role of ['orders','notes','res']){
   if(!input[role]?.length)continue;
   const p=align(input[role],role);if(!p)throw Error('Cabeçalhos incompatíveis: '+role);aligned[role]=p.matrix;
   sourceAudit.push([role,origins[role]||'Sessão',p.audit.rows,p.audit.header,p.audit.missing.join(', ')]);
   if(role==='res'&&p.audit.missing.includes('Item da reserva'))warnings.push('MB24 sem posição da reserva: não é seguro unir snapshots nem deduplicar por chave composta.');
   if(role==='res'&&['Item foi eliminado','Com registro final','Permitido movimento'].some(x=>p.audit.missing.includes(x)))warnings.push('MB24 sem todos os indicadores SAP de situação: saldo aberto inconclusivo; revise as colunas.');
 }
 if(!aligned.orders)throw Error('Selecione uma fonte de ordens IW38/IW39.');
 const parsed=A.read(aligned.orders,'Ordens');if(!parsed||!parsed.rows.length)throw Error('Nenhuma ordem SAP válida.');
 const merged=A.merge([parsed]), orderBy=new Map(merged.rows.map(o=>[key(o.id),o]));
 // Keep original order matrix for HI classifications and duplicate audit.
 // Engine picks a unique order; use the same first-row choice for projections.
 const canonRows=new Map();for(const o of parsed.rows){const k=key(o.id);if(!canonRows.has(k))canonRows.set(k,o)}
 const relationBatches=[];
 for(const role of ['notes','res'])if(aligned[role]){const p=R.read(aligned[role],origins[role]||role);if(!p)throw Error('Não foi possível normalizar '+role);relationBatches.push(p)}
 const rel=R.create([...canonRows.values()],relationBatches);
 const ecosystem=H.build({...input,...aligned},asOf), assets=ecosystem.PAINEL_ATIVOS, assetsBy=new Map(assets.map(r=>[r[0],r]));
 const orders=ecosystem.FATO_OS.map((r,rid)=>{
  const o=canonRows.get(key(r[0]))||{},a=assetsBy.get(r[2])||[];
  // Fields requested in the interface; maintain exact current dimensions, no inferred fleet.
  return {rid,id:String(r[0]),notes:String(r[1]||''),tag:String(r[2]||''),equipment:String(r[3]||''),family:r[4]||'Não identificada',assetFamily:o.family||'Não identificada',fleet:r[5]||'Não informada',fleetComp:a[6]||'Não informada',criticality:a[4]||'Não informada',date:r[6]||'',closed:r[7]||'',type:r[8]||'',activity:r[9]||'',status:r[10]||'',stage:A.status(r[10]),text:r[11]||'',nature:r[12]||'Não classificada',system:r[13]||'Não identificado',component:r[14]||'Não identificado',intervention:r[15]||'',symptom:r[16]||'',cause:r[17]||'',confidence:r[18]||'',evidence:r[19]||'',reduced:r[20],open:r[21],costReal:r[22],costPlan:o.costPlan??null,currency:o.currency||'Não informada',conflict:r[23]||'',repeat:r[24]==='SIM',origin:origins.orders||r[25],location:r[26]||'',fmea:r[27]||'',priority:o.priority||'',workCenter:o.workCenter||'',userStatus:o.usr||'',planned:o.planned||'',object:o.object||'',sort:o.sort||'',equipmentRaw:o.equipment||'',locationLabel:o.flLabel||'',identityConflict:String(r[23]||'').includes('Identidade conflitante:'),search:n([r[0],r[1],r[2],r[3],r[11],r[13],r[14],o.sort,o.equipment,o.object,o.fl,o.flLabel,...(o.identityCandidates||[])].join(' '))};
 });
 // Material rows never get multiplied by notes or the order costs.
 const noteIds=rel.notes.map((x,rid)=>({...x,rid,id:key(x.id),order:key(x.order)})),reserves=rel.reservations.map((x,rid)=>({...x,rid,order:key(x.order),material:key(x.material)||x.material,reducedPositive:x.reduced!==null&&x.reduced>0,open:R.isOpen(x)}));
 const links=rel.links.map(x=>({order:x.orderKey,note:x.noteKey,origin:x.origin}));
 if(merged.duplicates)warnings.push(merged.duplicates+' linhas duplicadas de OS. Primeira ocorrência preservada pelo motor; consulte auditoria.');
 if(rel.quality.duplicateReservationRows)warnings.push(rel.quality.duplicateReservationRows+' linhas MB24 indistinguíveis foram preservadas (sem deduplicação arbitrária).');
 const audit=[...ecosystem.AUDITORIA,...sourceAudit.map(x=>[asOf,'Ingestão '+x[0],x[2],x[1]+'; cabeçalho '+x[3]+'; colunas opcionais ausentes '+x[4]]),[asOf,'IW29 notas únicas',noteIds.length,'Deduplicação conforme data de modificação'],[asOf,'MB24 linhas idênticas',rel.quality.duplicateReservationRows,'Linhas preservadas; pode haver repetição real ou duplicidade do snapshot'],...warnings.map(x=>[asOf,'Aviso','REVISAR',x])];
 return {orders,notes:noteIds,reserves,links,assets,systems:ecosystem.SISTEMAS_ATIVOS,components:ecosystem.DIM_COMPONENTES,sos:ecosystem.SOS_CONTEXTO,audit,schema:H.schema,sources:sourceAudit,hasNotes:!!aligned.notes,hasMB24:!!aligned.res,warnings};
}
const dims=['family','assetFamily','fleet','fleetComp','tag','criticality','system','component','nature','type','stage','confidence','currency'];
const missing='Não informado';
function select(data,f={}){const q=n(f.q||'');return data.orders.filter(o=>(!f.from||o.date&&o.date>=f.from)&&(!f.to||o.date&&o.date<=f.to)&&(!q||o.search.includes(q))&&dims.every(k=>!f[k]||String(o[k]||missing)===f[k])).map(o=>o.rid)}
function related(data,ids,scope='linked'){
 const allIds=new Set(data.orders.map(o=>o.id)),chosen=new Set(ids.map(i=>data.orders[i].id)),allNotes=new Set(data.links.map(l=>l.note)),chosenNotes=new Set(data.links.filter(l=>chosen.has(l.order)).map(l=>l.note));
 return {res:data.reserves.filter(r=>scope==='all'||(scope==='unlinked'?!allIds.has(r.order):chosen.has(r.order))).map(r=>r.rid),notes:data.notes.filter(r=>scope==='all'||(scope==='unlinked'?!allNotes.has(r.id):chosenNotes.has(r.id))).map(r=>r.rid)}
}
function group(orders,dim,metric='count'){
 const m=new Map();for(const o of orders){const label=o[dim]||missing,currency=metric==='count'?'':o.currency, k=JSON.stringify([label,currency]),r=m.get(k)||{label,currency,value:0,covered:0};if(metric==='count'){r.value++;r.covered++}else{const val=o[metric];if(val!==null&&val!==undefined&&Number.isFinite(val)){r.value+=val;r.covered++}}m.set(k,r)}
 return [...m.values()].filter(x=>x.covered).sort((a,b)=>b.value-a.value||a.label.localeCompare(b.label))
}
function project(data){
 const fields=['rid','id','date','search','costReal','costPlan',...dims];
 return {
  orders:Object.fromEntries(fields.map(k=>[k,data.orders.map(o=>k==='rid'?o.rid:k==='costReal'||k==='costPlan'?o[k]??null:String(o[k]||(dims.includes(k)?missing:'')))])),
  reservations:{rid:data.reserves.map(x=>x.rid),order_id:data.reserves.map(x=>String(x.order||''))},
  notes:{rid:data.notes.map(x=>x.rid),id:data.notes.map(x=>String(x.id||''))},
  links:{order_id:data.links.map(x=>x.order),note_id:data.links.map(x=>x.note)}
 }
}
function materialTotals(rows){const m=new Map();for(const r of rows){if(!r.material||!r.unit)continue;const k=JSON.stringify([r.material,r.unit]),x=m.get(k)||{material:r.material,description:r.description,unit:r.unit,lines:0,orders:new Set(),reduced:null,balance:null,open:0};x.lines++;if(r.order)x.orders.add(r.order);if(r.reducedPositive)x.reduced=(x.reduced??0)+r.reduced;if(r.open){x.open++;if(r.balance!==null)x.balance=(x.balance??0)+r.balance}m.set(k,x)}return [...m.values()].map(x=>({...x,orders:x.orders.size})).sort((a,b)=>b.lines-a.lines)}
g.HISession={headers,alias,required,align,csv,build,select,related,group,project,materialTotals,dims,missing};
})(globalThis);
