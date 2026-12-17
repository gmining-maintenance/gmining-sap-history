/* Relational ETL for IW29 and MB24. No operational data embedded. */
(function(g){'use strict';
const E=g.SAPAnalytics, text=v=>String(v??'').trim(), key=v=>{const s=text(v);return /^\d+$/.test(s)&&!/^[0]+$/.test(s)?s.replace(/^0+/,''):''};
const noteFields={id:['Nota','Nº nota'],order:['Ordem'],description:['Descrição','Texto breve'],type:['Tipo de nota'],created:['Criado em','Data da nota'],modified:['Modificado em'],userStatus:['Status usuário','Status do usuário'],systemStatus:['Status do sistema'],priority:['Prioridade'],priorityText:['Texto prioridade'],equipment:E.fields.equipment,tag:E.fields.sort,location:E.fields.fl,object:E.fields.object,locationLabel:E.fields.flLabel,planner:['Grupo planej.'],workCenter:['CenTrabalho princ.'],desired:['Conclusão desejada'],coding:['Texto code para codificação'],groupCoding:['Texto de grupo de codificação'],assembly:['Conjunto'],breakdown:['Parada'],duration:['Duração da parada']};
const reserveFields={reservation:['Nº reserva','Número da reserva','Reserva'],order:['Ordem'],item:['Item da reserva','Item reserva','Nº item','Posição da reserva','RSPOS'],material:['Material'],description:['Texto breve material','Descrição material'],unit:['Unid.medida básica','Unidade de medida básica'],required:['Qtd.necessária','Quantidade necessária'],balance:['Quantidade diferença','Qtd.diferença'],reduced:['Quantidade reduzida'],recordQuantity:['Qtd. UM registro','Quantidade UM registro'],movement:['Permitido movimento'],deleted:['Item foi eliminado'],final:['Com registro final'],need:['Data da necessidade'],costCenter:['Centro custo']};
const kitFields={fleet:['Frota'],pm:['PM','Intervalo PM'],material:['COD SAP','Código SAP','Material'],description:['Descrição'],qty:['Quantidade'],pn:['Part Number']};
const fleetFields={tag:['TAG'],fleet:['Frota']};
function columns(row,fields){const h=row.map(E.norm);return Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.map(a=>h.indexOf(E.norm(a))).find(i=>i>=0)??-1]));}
function find(m){for(let i=0;i<Math.min(30,m.length);i++){const n=columns(m[i]||[],noteFields),r=columns(m[i]||[],reserveFields);if(r.reservation>=0&&r.order>=0&&r.material>=0&&r.required>=0&&r.balance>=0)return {role:'reservations',i,c:r};if(n.id>=0&&n.type>=0&&n.description>=0&&n.order>=0)return {role:'notes',i,c:n};const k=columns(m[i]||[],kitFields),f=columns(m[i]||[],fleetFields);if(k.fleet>=0&&k.pm>=0&&k.material>=0&&k.description>=0&&k.qty>=0)return {role:'kits',i,c:k};if(f.tag>=0&&f.fleet>=0)return {role:'fleets',i,c:f};}return null;}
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
  if(role==='notes'){if(!key(r.id)){audit.invalid++;continue}for(const k of ['created','modified','desired'])r[k]=E.date(get(k));r.duration=E.number(get('duration'));const ident=E.identity({sort:r.tag,equipment:r.equipment,object:r.object,fl:r.location,flLabel:r.locationLabel});r.sort=r.tag;r.tag=ident.t;r.identitySource=ident.source;r.identityCandidates=ident.candidates;r.identityEvidence=ident.evidence;r.identityConflict=!!ident.conf;}
  else if(role==='kits'){if(!r.fleet||!r.pm||!key(r.material)){audit.invalid++;continue}r.qty=E.number(get('qty'));}
  else if(role==='fleets'){if(!r.tag||!r.fleet){audit.invalid++;continue}}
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
 return {notes,reservations,kitRows:batches.filter(b=>b.role==='kits').flatMap(b=>b.rows),fleetRows:batches.filter(b=>b.role==='fleets').flatMap(b=>b.rows),links:noteLinks,hasNotes:noteBatches.length>0,hasReservations:reserveBatches.length>0,audits:batches.map(b=>b.audit),quality:{duplicateNotes,noteConflicts,duplicateReservationRows,notesWithoutOrderRef:notesWithoutOrderRef.length,orphanOrderRefs:orphanOrderRefs.length,unlinkedNotes:notes.filter(n=>!byNote.has(key(n.id))).length,multiOrderNotes:[...byNote.values()].filter(a=>a.length>1).length,orphanReservations:orphanReservations.length,blankMaterial:reservations.filter(r=>!r.material).length,quantityConflicts:reservations.filter(r=>r.quantityConflict).length}};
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

/* Technical evidence: separate a material's scope from the order's actual execution.
 * Rules are generic. No corporate codes, rows, trained model or kit BOM embedded.
 */
const materialRules=[
 ['Admissão / ar do motor','Filtro','Filtragem de admissão',/\b(?:FILT(?:RO|R)?|FILTER|ELEM(?:ENTO)? FILTR(?:ANTE)?) (?:DE )?(?:AR(?: DO)? MOTOR|AR(?! COND| CABINE)|AIR)\b|\b(?:AIR FILTER|FILTER AIR|AIR CLEANER)\b/],
 ['Admissão / ar do motor','Turbo','Admissão / turbo',/\b(TURBO(?:COMPRESSOR)?|TURBOCHARGER)\b/],
 ['Cabine / climatização','Filtro','Climatização',/\b(?:FILT(?:RO|R)?|FILTER|ELEM(?:ENTO)? FILTR(?:ANTE)?) (?:DE )?(?:CABINE|CABIN|AR COND)\b|\bCABIN FILTER\b/],
 ['Cabine / climatização','Componente de climatização','Climatização',/\b(AR COND(?:ICIONADO)?|GAS REFRIGERANTE|R134A|R 134 A|R134|R 134|EVAPORADOR|CONDENSADOR A C|AC COMPRESSOR|COMPRESSOR A C|HVAC)\b/],
 ['Pneus / rodas','Pneu','Pneus / rodas',/\b(PNEUS?|TYRE[S]?|TIRE[S]?|CAMARA DE AR|ARO DE RODA|WHEEL RIM|RIM WHEEL)\b/],
 ['Pneus / rodas','Material de reparação de pneus','Reparação de pneus',/\b(?:MANCHAO|RECAPAGEM|VULCANIZACAO)\b|\b(?:REMENDO|REFIL|CONSERTO)\b.*\b(?:PNEU[S]?|TYRE[S]?|TIRE[S]?)\b/],
 ['Combustível','Filtro','Filtragem de combustível',/\b(?:FILT(?:RO|R)?|FILTER|ELEM(?:ENTO)? FILTR(?:ANTE)?) (?:DE )?(?:COMB(?:USTIVEL)?|FUEL)\b|\b(?:FUEL FILTER|SEPARADOR DE AGUA|WATER SEPARATOR)\b/],
 ['Combustível','Injetor','Injeção de combustível',/\b(INJETOR(?:ES)?|INJECTOR(?:S)?|BICO INJETOR|INJECTION PUMP|BOMBA INJETORA)\b/],
 ['Arrefecimento','Radiador','Arrefecimento',/\b(RADIADOR|RADIATOR)\b/],
 ['Arrefecimento','Ventoinha','Arrefecimento',/\bVENTOINHA\b/],
 ['Arrefecimento','','Fluido de arrefecimento',/\b(COOLANT|ADITIVO RADIADOR|LIQUIDO ARREF(?:ECIMENTO)?|FLUIDO ARREF(?:ECIMENTO)?)\b/],
 ['Arrefecimento','Bomba','Arrefecimento',/\b(BOMBA D AGUA|BOMBA DE AGUA|WATER PUMP|PUMP GP WATER)\b/],
 ['Hidráulico','Filtro','Filtragem hidráulica',/\b(?:FILT(?:RO|R)?|FILTER|ELEM(?:ENTO)? FILTR(?:ANTE)?) (?:DE )?(?:HIDRAULIC[AO]|HIDR|HYDRAULIC)\b|\bHYDRAULIC FILTER\b/],
 ['Hidráulico','Bomba','Hidráulica',/\b(BOMBA HIDRAULICA|HYDRAULIC PUMP|PUMP GP HYDRAULIC)\b/],
 ['Hidráulico','Cilindro','Hidráulica',/\b(CILINDRO HIDRAULICO|HYDRAULIC CYLINDER|CYLINDER GP HYDRAULIC)\b/],
 ['Hidráulico','Mangueira','Hidráulica',/\b(MANGUEIRA HIDRAULICA|HYDRAULIC HOSE|HOSE HYDRAULIC|MANG HIDR)\b/],
 ['Hidráulico','Motor hidráulico','Hidráulica',/\b(MOTOR HIDRAULICO|HYDRAULIC MOTOR)\b/],
 ['Hidráulico','Válvula','Hidráulica',/\b(VALVULA HIDRAULICA|HYDRAULIC VALVE|VALVE HYDRAULIC|VALVULA PILOTO|JOYSTICK)\b/],
 ['Freios','Componente de freio','Freios',/\b(FREIO[S]?|FREI|BRAKE[S]?|LONA DE FREIO|PASTILHA DE FREIO)\b/],
 ['Direção','Componente de direção','Direção',/\b(DIRECAO|STEERING|TERMINAL DE DIRECAO|BARRA DE DIRECAO)\b/],
 ['Material rodante','Esteira','Material rodante',/\b(TRACK LINK|LINK ASSY TRACK|TRACK CHAIN|CORRENTE (?:DE )?ESTEIRA|ELO (?:DE )?ESTEIRA|TRACK SHOE|SAPATA (?:DE )?ESTEIRA|ESTEIRA[S]?)\b/],
 ['Material rodante','Rolete','Material rodante',/\b(TRACK ROLLER|ROLLER GP TRACK|ROLETE[S]?)\b/],
 ['Material rodante','Roda-guia','Material rodante',/\b(IDLER|RODA GUIA|RODA MOTRIZ|SPROCKET TRACK)\b/],
 ['Implementos / FPS','Borda cortante','Implementos / FPS',/\b(CUTTING EDGE|EDGE CUTTING|BORDA COR(?:TANTE)?|CANTO DE LAMINA|LAMINA DE CORTE)\b/],
 ['Implementos / FPS','Dente','Implementos / FPS',/\b(DENTE (?:DE )?CACAMBA|BUCKET TOOTH|TOOTH BUCKET|ENTREDENTE[S]?|PONTA DE DENTE|CAPAS? DE UNHAS?)\b/],
 ['Implementos / FPS','Componente de caçamba','Implementos / FPS',/\b(CACAMBA|BUCKET|ADAPTADOR DE DENTE|FPS)\b/],
 ['Transmissão / trem de força','Comando final','Trem de força',/\b(FINAL DRIVE|COMANDO FINAL)\b/],
 ['Transmissão / trem de força','Componente de transmissão','Trem de força',/\b(TRANSMISSAO|TRANSMISSION|DIFERENCIAL|DIFFERENTIAL|CARDAN|EMBREAG(?:EM)?|CLUTCH|CONVERSOR DE TORQUE|TORQUE CONVERTER)\b/],
 ['Lubrificação central','Bomba de graxa','Lubrificação central',/\b(BOMBA DE GRAXA|GREASE PUMP|LUBRIFICACAO CENTRAL|CENTRAL DE GRAXA)\b/],
 ['Motor diesel','Filtro','Filtragem de óleo do motor',/\b(ENGINE OIL FILTER|FILTER ENGINE OIL|FILT(?:RO|R)? (?:DE )?OLEO (?:DO )?MOTOR)\b/],
 ['Motor diesel','Pistão','Motor diesel',/\b(PISTAO (?:DO )?MOTOR|ENGINE PISTON|PISTON ENGINE|PISTON RING|RING PISTON|ANEL DE PISTAO)\b/],
 ['Motor diesel','Camisa','Motor diesel',/\b(CYLINDER LINER|CAMISA DE CILINDRO|CAMISA DO MOTOR)\b/],
 ['Motor diesel','Componente de motor','Motor diesel',/\b(JUNTA (?:DO )?MOTOR|CABECOTE (?:DO )?MOTOR|ENGINE HEAD|ENGINE GASKET|VIRABREQUIM|CRANKSHAFT|BIELA|CONNECTING ROD|CARTER (?:DO )?MOTOR)\b/],
 ['Elétrico / eletrônico','Alternador','Elétrica / carga',/\b(ALTERNADOR|ALTERNATOR)\b/],
 ['Elétrico / eletrônico','Motor de partida','Elétrica / partida',/\b(MOTOR DE PARTIDA|STARTER MOTOR|STARTING MOTOR|STARTER GP)\b/],
 ['Elétrico / eletrônico','Bateria','Elétrica / carga',/\b(BATERIA[S]?|BATTERY|BATTERIES)\b/],
 ['Elétrico / eletrônico','Chicote / conector','Elétrica / conexão',/\b(CHICOTE[S]?|WIRING HARNESS|CONECT(?:OR)? ELETR(?:ICO)?|ELECTRICAL CONNECTOR|CONECTOR DEUTSCH)\b/],
 ['Elétrico / eletrônico','Iluminação','Elétrica / iluminação',/\b(FAROL|FAROIS|LAMPADA[S]?|LANTERNA[S]?|LED BEACON|SINALIZADOR LED|HEADLAMP|LIGHT ASSY|GIROFLEX)\b/],
 ['Elétrico / eletrônico','Componente elétrico','Elétrica / eletrônica',/\b(FUSIVEL|FUSIVEIS|FUSE[S]?|RELE|RELAY|ELETRIC[AO]|ELECTRIC(?:AL)?|CHAVE GERAL|SIRENE (?:DE )?RE|BANDEIROLA)\b/],
 ['Suspensão','Componente de suspensão','Suspensão',/\b(SUSPENSAO|AMORTECEDOR(?:ES)?|SHOCK ABSORBER|SUSPENSION)\b/],
 ['Segurança / proteção','Equipamento de segurança','Segurança / proteção',/\b(CINTO DE SEGURANCA|SEAT BELT|EXTINTOR|SUPRESSAO INCENDIO|SUPRESSAO DE INCENDIO|FIRE SUPPRESSION)\b/],
 ['Perfuração / ar comprimido','Componente de perfuração','Perfuração / ar comprimido',/\b(COMPRESSOR DE AR|AIR COMPRESSOR|HASTE DE PERFURACAO|DRILL ROD|MASTRO DE PERFURACAO|DRILL BIT|BROCA DE PERFURACAO|PUNHO DE PERFURACAO|ADAPTADOR DE HASTE)\b/],
 ['Estrutura / acesso','Componente estrutural','Estrutura / acesso',/\b(ESCADA|CORRIMAO|GUARDA CORPO|CAB HANDRAIL|HANDRAIL|PARA ?BRISA|WINDSHIELD)\b/],
 ['Pós-tratamento / emissões','Fluido ARLA','Pós-tratamento / emissões',/\b(ARLA(?: 32)?|ADBLUE|DIESEL EXHAUST FLUID)\b/],
 ['Motor diesel','','Fluido do motor diesel',/\b(?:OLEO|LUBRIFICANTE) (?:LUBR(?:IFICANTE)? )?(?:DO |DE )?MOTOR(?: DIESEL)?\b/],
 ['Hidráulico','','Fluido hidráulico',/\b(?:OLEO|FLUIDO) (?:LUBR(?:IFICANTE)? )?HIDRAULIC[AO]\b/],
 ['Transmissão / trem de força','','Fluido de transmissão',/\b(?:OLEO|FLUIDO) (?:LUBR(?:IFICANTE)? )?(?:DE |DA |DO )?(?:TRANSMISSAO|DIFERENCIAL|COMANDO FINAL|TREM DE FORCA)\b/],
 ['Perfuração / ar comprimido','','Fluido de compressor de ar',/\b(?:OLEO|FLUIDO) (?:LUBR(?:IFICANTE)? )?(?:DE |DO )?COMPRESSOR DE AR\b/],
 ['Implementos / FPS','Ferramenta de penetração','Implementos / FPS',/\b(?:PONTA DE PENETRACAO (?:DE |DA )?CACAMBA|PONTA DE CACAMBA)\b/],
 ['Estrutura / acesso','Componente de acesso','Estrutura / acesso',/\b(?:DOBRADICA DE PORTA|FECHADURA DE PORTA|DEGRAU DE ESCADA)\b/],
 ['Pneus / rodas','Componente de roda','Pneus / rodas',/\b(?:VALVULA DE PNEU|ANEL TRAVA (?:DE )?ARO)\b/],
 ['', 'Filtro','Filtragem',/\bELEM(?:ENTO)? FILTR(?:ANTE)?\b/],
 ['', 'Filtro','Filtragem',/\b(FILTR[A-Z]*|FILTER|ELEMENTO FILTRANTE)\b/],
 ['', 'Mangueira','Mangueiras / conexões',/\b(HOSE|MANGUEIRAS?)\b/],
 ['', 'Vedação','Vedação',/\b(SEAL KIT|KIT SEAL|KIT (?:DE )?VEDAC[A-Z]*|O RING|ORING|RETENTOR|GASKET|JUNTA)\b/],
 ['', 'Rolamento','Rolamentos',/\b(BEARING|ROLAMENTOS?)\b/],
 ['', 'Sensor','Sensores',/\b(SENSOR(?:ES)?)\b/],
 ['', 'Válvula','Válvulas',/\b(VALVULA[S]?|VALVE[S]?)\b/],
 ['', 'Bomba','Bombas',/\b(BOMBA[S]?|PUMP[S]?)\b/],
 ['', '', 'Lubrificantes / fluidos',/\b(OLEO|LUBRIFICANTE|GRAXA|LUBR|GREASE)\b/]
];
const serviceRules=[
 ['Monitoramento de condição','Coleta / análise de óleo','Inspeção / diagnóstico',/\b(?:KIT (?:DE )?COLETA|FRASCO (?:DE )?COLETA|SERVICO.*ANALISE.*OLEO|AMOSTRA (?:DE )?OLEO)\b/],
 ['Sistemática / preventiva','Kit de preventiva','',/\bKIT\b.*\b(?:PREVENTIV[AO]|PM|MANUT(?:ENCAO)?)\b.*\b\d{2,5}\s*(?:H|HR|HRS|HS|HORAS)\b|\bKIT\b.*\bPREVENTIV[AO]\b/],
 ['Intervenção técnica','Serviço de manutenção','',/\bSERV(?:ICO)?\b.*\b(?:MANUT(?:ENCAO)?|MANUTENCAO PREVENTIVA|MANUTENCAO CORRETIVA)\b/],
 ['Intervenção técnica','Reparo / reforma','Reparo / correção',/\bSERV(?:ICO)?\b.*\b(?:CONSERTO|REFORMA|RECUPERACAO|RETIFIC[A-Z]*|REPARO|RECAP[A-Z]*|VULCANIZ[A-Z]*)\b/],
 ['','Serviço de fluidos / lubrificação','Serviço de fluidos / lubrificação',/\b(?:OLEO (?:LUBR(?:IFICANTE)? )?(?:(?:DE |DO |DA )?(?:MOTOR|TRANSMISSAO|DIFERENCIAL|COMANDO FINAL|COMPRESSOR DE AR)|HIDRAULIC[AO])|FLUIDO (?:HIDRAULIC[AO]|DE FREIO|DE ARREFECIMENTO)|LIQUIDO ARREF(?:ECIMENTO)?|COOLANT)\b/],
 ['Intervenção técnica','Reparação de pneus','Reparo / correção',/\b(?:REFIL|REMENDO|MANCHAO)\b.*\b(?:PNEU[S]?|CONSERTO)\b/]
];
const auxiliary=/\b(SEAL|VEDAC[A-Z]*|GASKET|JUNTA|BOLT|PARAF[A-Z]*|NUT|PORCA|WASHER|ARRUELA|O RING|ORING|KIT|REPAIR|REPARO)\b/;
const generic=/\b(PARAF[A-Z]*|BOLT|NUT|PORCA|WASHER|ARRUELA|ABRACADEIRA|CLAMP|FERRAMENTA|TOOL|FRETE|TRANSPORTE|LIMPEZA|SOLVENTE|GAS INDUSTRIAL|OXIGENIO|ELETRODO|LUVA|EPI|GRAXA|GREASE|OLEO LUBR)\b/;
const closed=o=>['Encerrada (ENCE)','Encerrada tecnicamente (ENTE)'].includes(o.stage);
const cancelled=o=>o.stage==='Não executada / cancelada';
const unknownSys=o=>!o.system||o.system==='Não identificado';
const unknownComp=o=>!o.component||o.component==='Não identificado';
const setUnique=a=>[...new Set(a.filter(Boolean))];
function signature(value){
 const d=E.norm(value),isFilter=/\b(?:FILT[A-Z]*|FILTER|ELEM(?:ENTO)? FILTR(?:ANTE)?)\b/.test(d),raw=materialRules.filter(x=>x[3].test(d)&&!(isFilter&&x[2].startsWith('Fluido'))&&!(x[1]==='Radiador'&&/\bADITIVO RADIADOR\b/.test(d)));
 const specific=raw.filter(x=>x[0]);
 // Air-conditioning and engine intake are distinctly named; don't conflate a split abbreviation.
 let hits=specific.length?specific:raw;
 if(specific.some(x=>x[0]==='Cabine / climatização')&&/\bAR COND\b/.test(d))hits=hits.filter(x=>x[0]!=='Admissão / ar do motor');
 const aux=auxiliary.test(d),svc=serviceRules.filter(x=>x[3].test(d)&&!(x[1]==='Serviço de fluidos / lubrificação'&&isFilter));
 let systems=setUnique(hits.map(x=>x[0])),components=aux?setUnique(hits.map(x=>x[1]).filter(x=>['Filtro','Vedação'].includes(x))):setUnique(hits.map(x=>x[1]));
 if(aux&&/\b(?:SEAL|VEDAC[A-Z]*|GASKET|JUNTA|O RING|ORING|RETENTOR)\b/.test(d))components=['Vedação'];
 const scopes=setUnique([...svc.filter(x=>x[1]!=='Serviço de fluidos / lubrificação'||!hits.length).map(x=>x[1]),...hits.map(x=>x[2])]);
 // The part's function suggests an activity family, not a replacement or completed job.
 // Never turn a generic seal kit or hardware into a claim of component replacement.
 const inferredActions=svc.map(x=>x[2]);
 if(!inferredActions.some(Boolean)&&components.includes('Filtro'))inferredActions.push('Serviço de filtragem');
 return {systems,components,scopes,natures:setUnique(svc.map(x=>x[0])),actions:setUnique(inferredActions),generic:generic.test(d)&&!systems.length&&!svc.length,auxiliary:aux};
}
function materialRank(o,r){
 if(!r.description||r.quantityConflict||!(r.required>0||r.reduced>0))return {rank:0,mode:'Sem quantidade consistente'};
 if(cancelled(o))return {rank:1,mode:'Intenção de OS cancelada'};
 if(!r.flagsPresent||r.state===states.review)return {rank:1,mode:'Metadados de reserva insuficientes'};
 if(r.deleted==='X'){
  if(r.reduced>0)return {rank:3,mode:'Histórica · eliminada com redução'};
  return closed(o)?{rank:1,mode:'Histórica · eliminada sem redução'}:{rank:0,mode:'Eliminada sem redução'};
 }
 return r.reduced>0?{rank:3,mode:'Redução registrada'}:{rank:2,mode:'Reserva prevista / associada'};
}
function kitIndex(rel){
 const fleet=new Map(),ambiguous=new Set(),kits=new Map(),catalog=new Map();
 for(const r of rel.fleetRows||[]){const k=E.norm(r.tag),f=E.norm(r.fleet);if(fleet.has(k)&&fleet.get(k)!==f)ambiguous.add(k);else fleet.set(k,f)}
 for(const k of ambiguous)fleet.delete(k);
 for(const r of rel.kitRows||[]){const f=E.norm(r.fleet),p=String(r.pm),code=key(r.material);if(!f||!p||!code)continue;
  let m=kits.get(f);if(!m){m=new Map();kits.set(f,m)}let v=m.get(p);if(!v){v=new Set();m.set(p,v)}v.add(code);
  appendMap(catalog,code,r);
 }return {fleet,kits,catalog};
}
function kitEvidence(o,materialCodes,ki){
 const f=ki.fleet.get(E.norm(o.tag)),m=ki.kits.get(f);if(!m||materialCodes.size<3||o.identityConflict)return null;
 const matches=[];for(const [pm,items] of m){const overlap=[...items].filter(k=>materialCodes.has(k)).length;if(items.size>=3&&overlap>=3&&overlap/items.size>=.8&&overlap/materialCodes.size>=.7)matches.push({pm,matched:overlap,total:items.size,orderMaterials:materialCodes.size,coverage:overlap/items.size,precision:overlap/materialCodes.size});}
 if(!matches.length)return null;matches.sort((a,b)=>b.coverage+b.precision-a.coverage-a.precision||b.matched-a.matched);
 const top=matches[0],ties=matches.filter(x=>Math.abs(x.coverage+x.precision-top.coverage-top.precision)<1e-9&&x.matched===top.matched);
 return {...top,pm:ties.map(x=>x.pm).join(' | '),fleet:f,ambiguous:ties.length>1};
}
function historicalModel(orders,idx){
 const map=new Map();
 for(const o of orders){if(!closed(o)||o.identityConflict||o.asset==='Sem ativo'||!o.asset||o.reviewed||o.confidence!=='Texto explícito'||unknownSys(o)||o.system==='Múltiplos sistemas'||!['Indício de falha','Intervenção técnica','Corretiva declarada'].includes(o.nature)||o.conflict||!o.family||o.family==='Não identificada')continue;
  const used=new Set();for(const r of idx.reserveByOrder.get(key(o.id))||[]){const code=key(r.material),sig=signature(r.description);if(!code||used.has(code)||materialRank(o,r).rank<3||sig.generic||sig.natures.length||sig.systems.some(s=>s!==o.system))continue;
   // Only coded maintenance components, not generic bolts or supplies.
   if(!sig.components.length&&!/\b(?:ELEM|ELEMENTO|ASSY|CONJ|CONJUNTO|COMPONENTE|PEC[AÇ]A)\b/.test(E.norm(r.description)))continue;
   used.add(code);const k=JSON.stringify([o.family,code]);let p=map.get(k);if(!p){p={total:0,counts:new Map()};map.set(k,p)}p.total++;let s=p.counts.get(o.system);if(!s){s={n:0,assets:new Set()};p.counts.set(o.system,s)}s.n++;s.assets.add(o.asset);
 }}
 const result=new Map();for(const [k,p] of map){const sorted=[...p.counts].sort((a,b)=>b[1].n-a[1].n),[system,top]=sorted[0];const purity=top.n/p.total;if(top.n>=8&&purity>=.90&&top.assets.size>=2)result.set(k,{system,support:p.total,agree:top.n,purity,assets:top.assets.size});}
 return result;
}
function enrichMaterials(orders,rel){
 const idx=index(rel),notes=new Map(rel.notes.map(n=>[key(n.id),n])),ki=kitIndex(rel),history=historicalModel(orders,idx);
 const cache=new Map(),getSig=d=>{if(!cache.has(d))cache.set(d,signature(d));return cache.get(d)};
 for(const o of orders){
  if(o.reviewed)continue;
  const before={nature:o.nature,system:o.system,component:o.component,symptom:o.symptom,intervention:o.intervention,confidence:o.confidence,rule:o.rule};
  const noteEvidence=[],fieldsChanged=[],materialEvidence=[],notesSeen=new Set(),materialByCode=new Map(),materialCodes=new Set();
  for(const l of idx.byOrder.get(key(o.id))||[]){const n=notes.get(l.noteKey);if(!n||n.identityConflict||o.tag&&n.tag&&o.tag!==n.tag)continue;const d=E.norm(n.description);if(!d||notesSeen.has(d)||d===E.norm(o.description))continue;notesSeen.add(d);
   const c=E.classify(n.description,'','','',n.assembly);noteEvidence.push({note:n.id,description:n.description,system:c.system,component:c.component,nature:c.nature,symptom:c.symptom,intervention:c.intervention,source:n.source,line:n.line,link:l.origin});
  }
  const noteSystems=setUnique(noteEvidence.filter(n=>n.system!=='Não identificado'&&n.system!=='Múltiplos sistemas').map(n=>n.system));
  const noteComponents=setUnique(noteEvidence.filter(n=>n.component!=='Não identificado'&&n.component!=='Múltiplos componentes').map(n=>n.component));
  const noteNatures=setUnique(noteEvidence.filter(n=>n.nature!=='Não classificada').map(n=>n.nature));
  const noteActions=setUnique(noteEvidence.filter(n=>n.intervention!=='Não informada').map(n=>n.intervention));
  const noteSymptoms=setUnique(noteEvidence.filter(n=>n.symptom!=='Não informado').map(n=>n.symptom));
  for(const r of idx.reserveByOrder.get(key(o.id))||[]){
   const qual=materialRank(o,r),code=key(r.material),d=E.norm(r.description);if(!d||!qual.rank)continue;
   const id=JSON.stringify([code||r.material,d]);let old=materialByCode.get(id);if(!old||qual.rank>old.qual.rank)materialByCode.set(id,{r,qual,code});
  }
  for(const {r,qual,code} of materialByCode.values()){
   const s=getSig(r.description);let sys=s.systems.slice(),parts=s.components.slice(),scopes=s.scopes.slice(),catalogEvidence=[];
   if(qual.rank>=2&&code)materialCodes.add(code);
   const catalog=ki.catalog.get(code)||[],f=ki.fleet.get(E.norm(o.tag)),same=catalog.filter(c=>E.norm(c.fleet)===f),chosen=same.length?same:catalog;
   if(chosen.length){const cs=chosen.map(c=>({r:c,s:getSig(c.description)})),cSys=setUnique(cs.flatMap(x=>x.s.systems)),cParts=setUnique(cs.flatMap(x=>x.s.components));
    if(!sys.length&&cSys.length===1){sys=cSys;catalogEvidence=cs.filter(x=>x.s.systems.includes(cSys[0])).slice(0,3).map(x=>({description:x.r.description,fleet:x.r.fleet,pm:x.r.pm,source:x.r.source,line:x.r.line}));}
    if(!parts.length&&cParts.length===1)parts=cParts;if(!scopes.length&&cSys.length===1)scopes=setUnique(cs.flatMap(x=>x.s.scopes));
   }
   const h=code&&qual.rank>=2&&!sys.length&&!s.generic?history.get(JSON.stringify([o.family,code])):null;
   if(sys.length||parts.length||scopes.length||s.natures.length||h)materialEvidence.push({material:r.material,description:r.description,systems:sys,components:parts,scopes,natures:s.natures,actions:s.actions,rank:qual.rank,mode:qual.mode,catalogEvidence,history:h||null,reservation:r.reservation,source:r.source,line:r.line,reduced:r.reduced,state:r.state});
  }
  const primary=materialEvidence.filter(m=>m.rank>=2),secondary=materialEvidence.filter(m=>m.rank===1);
  const materialSystems=setUnique(primary.flatMap(m=>m.systems)),secondarySystems=setUnique(secondary.flatMap(m=>m.systems));
  const materialParts=setUnique(primary.flatMap(m=>m.components)),materialScopes=setUnique(primary.flatMap(m=>m.scopes)),materialNatures=setUnique(primary.flatMap(m=>m.natures)),materialActions=setUnique(primary.flatMap(m=>m.actions));
  if(materialActions.length===2&&materialActions.includes('Serviço de filtragem')&&materialActions.includes('Serviço de fluidos / lubrificação'))materialActions.splice(0,materialActions.length,'Serviço de fluidos e filtros');
  const assoc=primary.filter(m=>m.history),counts=new Map();for(const m of assoc){const a=counts.get(m.history.system)||new Map();a.set(key(m.material),m.history);counts.set(m.history.system,a)}
  const historySystems=[...counts].filter(([,a])=>a.size>=2||[...a.values()].some(h=>h.agree>=20&&h.purity>=.95)).map(([s])=>s);
  const kit=kitEvidence(o,materialCodes,ki);
  o.materialBefore=before;o.materialEvidence=materialEvidence;o.noteEvidence=noteEvidence;o.materialSystems=materialSystems;o.materialNoteSystems=noteSystems;o.materialHistoricalSystems=historySystems;o.materialSecondarySystems=secondarySystems;o.kitMatch=kit;o.materialConfidence='Insuficiente';o.materialConflict=false;o.materialEnriched=false;
  o.materialContext=cancelled(o)?'OS cancelada · intenção':closed(o)?'OS encerrada · histórico':active(o)?'OS ativa · escopo previsto':'Status indefinido';
  const explicit=!unknownSys(o)&&o.system!=='Múltiplos sistemas';
  const noteConflict=noteSystems.length>1||(explicit&&noteSystems.length===1&&noteSystems[0]!==o.system);
  const matConflict=explicit&&materialSystems.length>0&&!materialSystems.includes(o.system),crossConflict=noteSystems.length===1&&materialSystems.length>0&&!materialSystems.includes(noteSystems[0]);
  o.materialConflict=noteConflict||matConflict||crossConflict||noteNatures.length>1||materialNatures.length>1||!!(kit&&before.nature==='Corretiva declarada')||(before.nature==='Corretiva declarada'&&(noteNatures.includes('Sistemática / preventiva')||materialNatures.includes('Sistemática / preventiva')))||(before.nature==='Sistemática / preventiva'&&noteNatures.includes('Corretiva declarada'))||
   (noteNatures.length===1&&materialNatures.length===1&&noteNatures[0]!==materialNatures[0]&&['Monitoramento de condição','Sistemática / preventiva'].includes(materialNatures[0]));
  const assign=(field,value,source)=>{if(value&&o[field]!==value){o[field]=value;fieldsChanged.push(field+' ← '+source);}};
  const clearSystem=noteSystems.length===1&&(!materialSystems.length||materialSystems.includes(noteSystems[0]))?noteSystems[0]:noteSystems.length===0&&materialSystems.length===1?materialSystems[0]:'';
  if(!cancelled(o)){
   if(unknownSys(o)&&!noteConflict&&!crossConflict){
    if(clearSystem){assign('system',clearSystem,noteSystems.includes(clearSystem)?'IW29':'MB24');o.systemCandidates=[clearSystem];o.confidence=noteSystems.includes(clearSystem)?(materialSystems.includes(clearSystem)?'Nota + material':'Nota IW29'):'Material MB24';}
    else if(!noteSystems.length&&materialSystems.length>1){assign('system','Múltiplos sistemas','MB24');o.systemCandidates=materialSystems;o.confidence='Material MB24 · múltiplos';}
    else if(!noteSystems.length&&!materialSystems.length&&historySystems.length===1){assign('system',historySystems[0],'Associação histórica');o.systemCandidates=historySystems;o.confidence='Material · associação histórica';}
   }
   if(unknownComp(o)&&!noteConflict&&!matConflict&&!crossConflict){
    const compatible=primary.filter(m=>!m.systems.length||unknownSys(o)||o.system==='Múltiplos sistemas'||m.systems.includes(o.system));
    const pc=setUnique(compatible.flatMap(m=>m.components));const candidate=noteComponents.length===1&&(!pc.length||pc.includes(noteComponents[0]))?noteComponents[0]:!noteComponents.length&&pc.length===1?pc[0]:'';
    if(candidate){assign('component',candidate,noteComponents.includes(candidate)?'IW29':'MB24');o.componentCandidates=[candidate];}
    else if(!noteComponents.length&&pc.length>1&&materialSystems.length<=1){assign('component','Múltiplos componentes','MB24');o.componentCandidates=pc;}
   }
   if(o.nature==='Não classificada'){
    if(noteNatures.length===1&&!o.materialConflict&&!(noteNatures[0]==='Indício de falha'&&o.negatedSymptoms?.length)){assign('nature',noteNatures[0],'IW29');o.rule='Escopo descrito em nota vinculada (IW29)';}
    else if(materialNatures.length===1&&!noteNatures.length&&!o.materialConflict){assign('nature',materialNatures[0],'MB24');o.rule='Natureza provável por material / serviço MB24';}
    else if(kit&&!noteNatures.length&&!materialNatures.length&&!o.materialConflict){assign('nature','Sistemática / preventiva','Kit por frota');o.rule='Assinatura de kit por frota; não comprova execução';}
    else if(!noteNatures.length&&!materialNatures.length&&!o.materialConflict&&(materialSystems.length||materialParts.length)&&primary.some(m=>m.components.length||m.systems.length)){assign('nature','Intervenção técnica','MB24');o.rule='Escopo técnico provável por materiais associados';}
   }
   // Administrative fallback (local PM convention). It cannot manufacture a failure,
   // intervention, component, or execution. Explicit evidence always has priority.
   if(o.nature==='Não classificada'&&!o.conflict&&!o.materialConflict&&!noteNatures.length&&!materialNatures.length&&!kit&&
      E.norm(o.type)==='PM01'&&text(o.activity).padStart(3,'0')==='001'){
    assign('nature','Corretiva provável (SAP)','PM01 + 001');
    o.rule='Tipo PM01 + atividade 001: contexto administrativo provável; sem natureza técnica comprovada';
   }
   if(o.symptom==='Não informado'&&!o.negatedSymptoms?.length&&noteSymptoms.length===1&&!o.materialConflict){assign('symptom',noteSymptoms[0],'IW29');o.symptoms=[o.symptom];}
   if(o.intervention==='Não informada'&&!o.materialConflict){if(noteActions.length===1){assign('intervention',noteActions[0],'IW29');o.interventions=[o.intervention];}
    else if(!noteActions.length&&materialActions.length===1){assign('intervention',materialActions[0]+' (provável MB24)','MB24');o.interventions=[o.intervention];}}
  }
  // Scope is deliberately not a verb or proof of physical use. Multiple scopes remain visible.
  const scopes=materialScopes.length?materialScopes:secondary.length?setUnique(secondary.flatMap(m=>m.scopes)):[];
  o.technicalScope=scopes.length===1?scopes[0]:scopes.length>1?'Múltiplos escopos':'Sem escopo material';
  o.materialScopes=scopes;o.classificationChanges=fieldsChanged;
  o.materialEnriched=fieldsChanged.length>0;
  o.materialConfidence=o.materialConflict?'Conflitante':cancelled(o)?'Intenção / cancelada':(noteSystems.length===1&&materialSystems.includes(noteSystems[0])||explicit&&materialSystems.includes(before.system))?'Corroborada':o.confidence==='Material · associação histórica'?'Associação histórica':materialSystems.length||materialNatures.length||materialParts.length?'Moderada':historySystems.length?'Associação histórica':noteEvidence.length&&noteSystems.length?'Nota vinculada':secondary.length?'Histórica · baixa':primary.length?'Baixa':'Insuficiente';
 }
 return orders;
}
g.SAPRelations={read,create,index,slice,states,isOpen,active,key,age,materialTotals,enrichMaterials,signature,materialRank,kitIndex,historicalModel,kitEvidence};
})(globalThis);
