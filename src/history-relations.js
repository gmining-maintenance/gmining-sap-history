/* Relational ETL for IW29 and MB24. No operational data embedded. */
(function(g){'use strict';
const E=g.SAPAnalytics, text=v=>String(v??'').trim(), key=v=>{const s=text(v);return /^\d+$/.test(s)&&!/^[0]+$/.test(s)?s.replace(/^0+/,''):''};
const noteFields={id:['Nota','Nº nota'],order:['Ordem'],description:['Descrição','Texto breve'],type:['Tipo de nota'],created:['Criado em','Data da nota'],modified:['Modificado em'],userStatus:['Status usuário','Status do usuário'],systemStatus:['Status do sistema'],priority:['Prioridade'],priorityText:['Texto prioridade'],equipment:['Equipamento'],tag:['Campo de ordenação'],location:['Local de instalação'],object:['Denominação do objeto técnico','Denominação do loc.instalação'],planner:['Grupo planej.'],workCenter:['CenTrabalho princ.'],desired:['Conclusão desejada'],coding:['Texto code para codificação'],groupCoding:['Texto de grupo de codificação'],assembly:['Conjunto'],breakdown:['Parada'],duration:['Duração da parada']};
const reserveFields={reservation:['Nº reserva','Número da reserva','Reserva'],order:['Ordem'],item:['Item da reserva','Item reserva','Nº item','Posição da reserva','RSPOS'],material:['Material'],description:['Texto breve material','Descrição material'],unit:['Unid.medida básica','Unidade de medida básica'],required:['Qtd.necessária','Quantidade necessária'],balance:['Quantidade diferença','Qtd.diferença'],reduced:['Quantidade reduzida'],recordQuantity:['Qtd. UM registro','Quantidade UM registro'],movement:['Permitido movimento'],deleted:['Item foi eliminado'],final:['Com registro final'],need:['Data da necessidade'],costCenter:['Centro custo']};
function columns(row,fields){const h=row.map(E.norm);return Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.map(a=>h.indexOf(E.norm(a))).find(i=>i>=0)??-1]));}
function find(m){for(let i=0;i<Math.min(30,m.length);i++){const n=columns(m[i]||[],noteFields),r=columns(m[i]||[],reserveFields);if(r.reservation>=0&&r.order>=0&&r.material>=0&&r.required>=0&&r.balance>=0)return {role:'reservations',i,c:r};if(n.id>=0&&n.type>=0&&n.description>=0&&n.order>=0)return {role:'notes',i,c:n};}return null;}
const states={deleted:'Eliminada',final:'Registro final',allowed:'Saldo aberto · movimento permitido',blocked:'Saldo aberto · movimento não permitido',zero:'Saldo zero · sem registro final',review:'Revisar dados'};
function reserveState(r){
 const flags=[r.deleted,r.final,r.movement];if(r.deleted==='X')return states.deleted;if(r.final==='X')return states.final;
 if(!r.flagsPresent||flags.some(x=>x!==''&&x!=='X')||r.balance===null||r.balance<0||r.quantityConflict)return states.review;
 return r.balance>0?(r.movement==='X'?states.allowed:states.blocked):states.zero;
}
const isOpen=r=>r.state===states.allowed||r.state===states.blocked;
function read(m,source='Arquivo'){
 const found=find(m);if(!found)return null;const {role,i,c}=found,rows=[],audit={role,source,header:i+1,read:0,invalid:0,fields:Object.keys(c).filter(k=>c[k]>=0),missing:Object.keys(c).filter(k=>c[k]<0)};
 for(let j=i+1;j<m.length;j++){const line=m[j]||[];if(!line.some(v=>text(v)))continue;audit.read++;const get=k=>c[k]>=0?line[c[k]]??'':'';
  let r={source,line:j+1};for(const k of Object.keys(c))r[k]=text(get(k));
  if(role==='notes'){if(!key(r.id)){audit.invalid++;continue}for(const k of ['created','modified','desired'])r[k]=E.date(get(k));r.duration=E.number(get('duration'));}
  else{if(!key(r.reservation)){audit.invalid++;continue}for(const k of ['required','balance','reduced','recordQuantity'])r[k]=E.number(get(k));r.need=E.date(get('need'));for(const k of ['deleted','final','movement'])r[k]=r[k].toUpperCase();r.flagsPresent=['deleted','final','movement'].every(k=>c[k]>=0);r.quantityConflict=r.required!==null&&r.reduced!==null&&r.balance!==null&&Math.abs(r.required-r.reduced-r.balance)>1e-6;r.state=reserveState(r);}
  rows.push(r);
 }return {role,rows,audit};
}
function appendMap(map,k,v){let a=map.get(k);if(!a){a=[];map.set(k,a)}a.push(v)}
function create(orders,batches){
 const noteBatches=batches.filter(b=>b.role==='notes'),reserveBatches=batches.filter(b=>b.role==='reservations');
 // MB24 without item identifier cannot safely merge overlapping snapshots.
 if(reserveBatches.length>1)throw Error('Selecione apenas uma aba MB24 por sessão. Sem posição de reserva confiável, unir snapshots pode duplicar itens.');
 const orderMap=new Map(orders.map(o=>[key(o.id),o])),noteMap=new Map(),reservations=reserveBatches.flatMap(b=>b.rows),links=new Map(),notesWithoutOrderRef=[],orphanOrderRefs=[];let duplicateNotes=0,noteConflicts=0,duplicateReservationRows=0;
 for(const b of noteBatches)for(const n of b.rows){const k=key(n.id),old=noteMap.get(k);if(old){duplicateNotes++;if(['order','description','userStatus','systemStatus','equipment'].some(f=>old[f]!==n[f]))noteConflicts++;if((old.modified||'')>(n.modified||''))continue;}noteMap.set(k,n);}
 const notes=[...noteMap.values()];
 function link(n,o,origin){const nk=key(n),ok=key(o);if(!noteMap.has(nk)||!orderMap.has(ok))return false;const id=JSON.stringify([nk,ok]);let v=links.get(id);if(!v){v={note:noteMap.get(nk).id,order:orderMap.get(ok).id,noteKey:nk,orderKey:ok,origin};links.set(id,v)}else if(v.origin!==origin)v.origin='IW29 + IW39';return true;}
 for(const n of notes){if(key(n.order)&&!link(n.id,n.order,'IW29'))notesWithoutOrderRef.push(n);}
 for(const o of orders){if(key(o.note)&&!link(o.note,o.id,'IW39'))orphanOrderRefs.push({order:o.id,note:o.note});}
 const noteLinks=[...links.values()],byNote=new Map(),byOrder=new Map(),reserveByOrder=new Map(),orphanReservations=[],seen=new Set();
 for(const l of noteLinks){appendMap(byNote,l.noteKey,l);appendMap(byOrder,l.orderKey,l);}
 for(const r of reservations){const k=key(r.order);r.orderKey=k;r.linked=orderMap.has(k);if(r.linked)appendMap(reserveByOrder,k,r);else orphanReservations.push(r);const sig=JSON.stringify(Object.entries(r).filter(([k])=>!['source','line','orderKey','linked'].includes(k)).map(([,v])=>v));if(seen.has(sig))duplicateReservationRows++;else seen.add(sig);}
 return {notes,reservations,links:noteLinks,hasNotes:noteBatches.length>0,hasReservations:reserveBatches.length>0,audits:batches.map(b=>b.audit),quality:{duplicateNotes,noteConflicts,duplicateReservationRows,notesWithoutOrderRef:notesWithoutOrderRef.length,orphanOrderRefs:orphanOrderRefs.length,unlinkedNotes:notes.filter(n=>!byNote.has(key(n.id))).length,multiOrderNotes:[...byNote.values()].filter(a=>a.length>1).length,orphanReservations:orphanReservations.length,blankMaterial:reservations.filter(r=>!r.material).length,quantityConflicts:reservations.filter(r=>r.quantityConflict).length}};
}
const active=o=>['Aberta','Liberada','Liberada com MOME'].includes(o.stage);
function index(rel){const byNote=new Map(),byOrder=new Map(),reserveByOrder=new Map();for(const l of rel.links){appendMap(byNote,l.noteKey,l);appendMap(byOrder,l.orderKey,l);}for(const r of rel.reservations)if(r.linked)appendMap(reserveByOrder,r.orderKey,r);return {byNote,byOrder,reserveByOrder};}
function slice(rel,orders,idx=index(rel),scope='linked'){
 const ids=new Set(orders.map(o=>key(o.id))),links=rel.links.filter(l=>ids.has(l.orderKey)),noteKeys=new Set(links.map(l=>l.noteKey));
 const notes=rel.notes.filter(n=>scope==='all'||(scope==='unlinked'?!idx.byNote.has(key(n.id)):noteKeys.has(key(n.id))));
 const reservations=rel.reservations.filter(r=>scope==='all'||(scope==='unlinked'?!r.linked:r.linked&&ids.has(r.orderKey)));
 const cross=orders.map(o=>{const k=key(o.id),ls=idx.byOrder.get(k)||[],rs=idx.reserveByOrder.get(k)||[],open=rs.filter(isOpen),review=rs.filter(r=>r.state===states.review||r.quantityConflict);let materialState=!rel.hasReservations?'MB24 não carregada':!rs.length?'Sem linhas na exportação':open.length?'Saldo aberto':review.length?'Revisar dados':rs.every(r=>[states.deleted,states.final].includes(r.state))?'Final / eliminada':'Saldo zero / verificar';return {id:o.id,asset:o.assetLabel,description:o.description,stage:o.stage,workCenter:o.workCenter,planned:o.planned,active:active(o),noteCount:rel.hasNotes?ls.length:null,notes:ls.map(l=>l.note).join(' | '),reserveCount:rel.hasReservations?rs.length:null,openCount:rel.hasReservations?open.length:null,reviewCount:rel.hasReservations?review.length:null,materialState};});
 return {notes,reservations,links,cross};
}
function age(n,reference){if(!n.created||!reference)return null;const d=(Date.parse(reference)-Date.parse(n.created))/86400000;return Number.isFinite(d)&&d>=0?d:null;}
function materialTotals(rows){const m=new Map();for(const r of rows){if(!r.material||!r.unit||!isOpen(r))continue;let k=JSON.stringify([r.material,r.unit]),v=m.get(k);if(!v){v={material:r.material,unit:r.unit,description:r.description,lines:0,balance:0,orders:new Set()};m.set(k,v)}v.lines++;v.balance+=r.balance;if(r.orderKey)v.orders.add(r.orderKey);}return [...m.values()].map(v=>({...v,orders:v.orders.size})).sort((a,b)=>b.lines-a.lines||a.material.localeCompare(b.material));}

/* Material intelligence v1.1: qualitative scope inference, never consumption. */
const materialRules=[
 ['Elétrico / eletrônico','Alternador',/\b(ALTERNADOR|ALTERNATOR)\b/],
 ['Elétrico / eletrônico','Motor de partida',/\b(MOTOR DE PARTIDA|STARTER MOTOR|STARTING MOTOR|STARTER GP)\b/],
 ['Combustível','Injetor',/\b(INJETOR(?:ES)?|INJECTOR(?:S)?)\b/],
 ['Arrefecimento','Radiador',/\b(RADIADOR|RADIATOR)\b/],
 ['Arrefecimento','Bomba',/\b(BOMBA D AGUA|BOMBA DE AGUA|WATER PUMP|PUMP GP WATER)\b/],
 ['Hidráulico','Bomba',/\b(BOMBA HIDRAULICA|HYDRAULIC PUMP|PUMP GP HYDRAULIC)\b/],
 ['Hidráulico','Cilindro',/\b(CILINDRO HIDRAULICO|HYDRAULIC CYLINDER|CYLINDER GP HYDRAULIC)\b/],
 ['Hidráulico','Mangueira',/\b(MANGUEIRA HIDRAULICA|HYDRAULIC HOSE|HOSE HYDRAULIC)\b/],
 ['Freios','Disco de freio',/\b(DISCO DE FREIO|BRAKE DISC|BRAKE DISK|DISC BRAKE)\b/],
 ['Material rodante','Esteira',/\b(TRACK LINK|LINK ASSY TRACK|TRACK CHAIN|CORRENTE DE ESTEIRA|ELO DE ESTEIRA)\b/],
 ['Material rodante','Rolete',/\b(TRACK ROLLER|ROLLER GP TRACK|ROLETE DE ESTEIRA)\b/],
 ['Material rodante','Roda-guia',/\b(IDLER|RODA GUIA)\b/],
 ['Implementos / FPS','Borda cortante',/\b(CUTTING EDGE|EDGE CUTTING|BORDA CORTANTE)\b/],
 ['Implementos / FPS','Dente',/\b(DENTE DE CACAMBA|BUCKET TOOTH|TOOTH BUCKET)\b/],
 ['Transmissão / trem de força','Comando final',/\b(FINAL DRIVE|COMANDO FINAL)\b/],
 ['Motor diesel','Pistão',/\b(PISTAO DO MOTOR|ENGINE PISTON|PISTON ENGINE)\b/],
 ['Motor diesel','Camisa',/\b(CYLINDER LINER|CAMISA DE CILINDRO|CAMISA DO MOTOR)\b/],
 ['Motor diesel','Anel de pistão',/\b(PISTON RING|RING PISTON|ANEL DE PISTAO)\b/],
 ['Admissão / ar do motor','Filtro',/\b(AIR FILTER|FILTER AIR|FILTRO DE AR)\b/],
 ['Combustível','Filtro',/\b(FUEL FILTER|FILTER FUEL|FILTRO DE COMBUSTIVEL)\b/],
 ['Cabine / climatização','Filtro',/\b(CABIN FILTER|FILTER CABIN|FILTRO DE CABINE)\b/],
 ['Motor diesel','Filtro',/\b(ENGINE OIL FILTER|FILTER ENGINE OIL|FILTRO DE OLEO DO MOTOR)\b/],
 ['', 'Mangueira',/\b(HOSE|MANGUEIRAS?)\b/],
 ['', 'Vedação',/\b(SEAL KIT|KIT SEAL|KIT DE VEDACAO|O RING|ORING|RETENTOR)\b/],
 ['', 'Rolamento',/\b(BEARING|ROLAMENTOS?)\b/]
];
function enrichMaterials(orders,rel){
 const idx=index(rel), notes=new Map(rel.notes.map(n=>[key(n.id),n]));
 for(const o of orders){
  if(o.reviewed)continue;
  const rs=idx.reserveByOrder.get(key(o.id))||[], evidence=[], seen=new Set(), candidates=new Set(), parts=new Set(), noteSystems=new Set();
  const before={nature:o.nature,system:o.system,component:o.component,intervention:o.intervention,confidence:o.confidence,rule:o.rule};
  for(const l of idx.byOrder.get(key(o.id))||[]){const n=notes.get(l.noteKey);if(!n)continue;const c=E.classify(n.description,'','','','');if(c.systemCandidates.length===1)noteSystems.add(c.systemCandidates[0]);}
  for(const r of rs){
   const d=E.norm(r.description), sig=JSON.stringify([r.material,d]);if(!d||seen.has(sig)||r.deleted==='X'||r.quantityConflict||!(r.required>0||r.reduced>0))continue;
   seen.add(sig);
   // Generic seal/fastener descriptions must not imply replacement of the named assembly.
   const auxiliary=/\b(SEAL|VEDACAO|GASKET|JUNTA|BOLT|PARAFUSO|NUT|PORCA|WASHER|ARRUELA|O RING|ORING|KIT|REPAIR|REPARO)\b/.test(d);
   const hits=materialRules.filter(([s,c,rx])=>rx.test(d));
   const specific=hits.filter(h=>h[0]);const selected=specific.length?specific:hits;
   for(const [s,c] of selected){if(s)candidates.add(s);if(!auxiliary)parts.add(c);evidence.push({material:r.material,description:r.description,system:s,component:auxiliary?'Auxiliar / kit':c,reservation:r.reservation,source:r.source,line:r.line,reduced:r.reduced,state:r.state});}
  }
  o.materialBefore=before;o.materialEvidence=evidence;o.materialSystems=[...candidates];o.materialNoteSystems=[...noteSystems];o.materialConfidence='Insuficiente';o.materialConflict=false;o.materialEnriched=false;
  const explicit=o.system!=='Não identificado'&&o.system!=='Múltiplos sistemas';
  const all=new Set([...candidates,...noteSystems,...(explicit?[o.system]:o.systemCandidates||[])]);
  if(all.size>1){o.materialConflict=true;o.materialConfidence='Conflitante';continue;}
  if(!evidence.length)continue;
  const system=[...candidates][0], strong=!!system&&candidates.size===1&&parts.size>0;
  o.materialConfidence=strong?(explicit||noteSystems.has(system)?'Corroborada':'Moderada'):'Baixa';
  if(!strong)continue;
  if(o.system==='Não identificado'){o.system=system;o.systemCandidates=[system];o.confidence='Material MB24';o.materialEnriched=true;}
  if(o.component==='Não identificado'&&parts.size===1){o.component=[...parts][0];o.componentCandidates=[o.component];o.materialEnriched=true;}
  if(o.nature==='Não classificada'&&o.stage!=='Não executada / cancelada'){o.nature='Intervenção técnica';o.rule='Escopo provável por material MB24; execução não comprovada';o.materialEnriched=true;}
  if(o.intervention==='Não informada'&&o.nature==='Intervenção técnica'&&parts.size===1){o.intervention='Substituição provável (MB24)';o.interventions=[o.intervention];o.materialEnriched=true;}
 }
 return orders;
}

g.SAPRelations={read,create,index,slice,states,isOpen,active,key,age,materialTotals,enrichMaterials};
})(globalThis);
