/* Dicionário técnico genérico. Nenhuma linha de exportação SAP. */
(function(g){'use strict';
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
const abbreviations=Object.freeze({VAZ:'VAZAMENTO',VAZAM:'VAZAMENTO',MANG:'MANGUEIRA',HIDR:'HIDRAULICO',HIDRAUL:'HIDRAULICO',CIL:'CILINDRO',SUBST:'SUBSTITUIR',TROC:'TROCAR',FILT:'FILTRO',FILTR:'FILTRO',ELETR:'ELETRICO',CONDIC:'CONDICIONADO',COMB:'COMBUSTIVEL',LUBR:'LUBRIFICACAO',INSPEC:'INSPECAO',VERIF:'VERIFICAR',ARREF:'ARREFECIMENTO',TRANSM:'TRANSMISSAO',DIFER:'DIFERENCIAL',RET:'RETENTOR',CHIC:'CHICOTE',SENS:'SENSOR',BAT:'BATERIA',DIAGN:'DIAGNOSTICO',REAP:'REAPERTO',CONTAM:'CONTAMINACAO',DESG:'DESGASTE',TRINC:'TRINCA',MONT:'MONTAGEM',INST:'INSTALACAO',ELET:'ELETRICO',SUSBTITUICAO:'SUBSTITUICAO',SUBISTITUICAO:'SUBSTITUICAO',SUBTITUICAO:'SUBSTITUICAO',REFORFA:'REFORMA',MANGOTE:'MANGUEIRA'});
const glossary=[...new Set([...Object.values(abbreviations),'VAZAMENTO','MANGUEIRA','HIDRAULICO','HIDRAULICA','CILINDRO','VALVULA','BOMBA','FREIO','FREIOS','RADIADOR','MOTOR','DIESEL','COMBUSTIVEL','FILTRO','ESTEIRA','ROLETE','SAPATA','DIFERENCIAL','CONVERSOR','TRANSMISSAO','PNEU','CABINE','CLIMATIZACAO','ALTERNADOR','BATERIA','CHICOTE','SENSOR','RETENTOR','ROLAMENTO','BUCHA','PINHAO','TRINCA','DESGASTE','FOLGA','VIBRACAO','RUIDO','SUPERAQUECIMENTO','CONTAMINACAO','LIMALHA','PRESSAO','INSPECAO','SUBSTITUIR','CORRIGIR','AJUSTAR','REPARAR','SOLDA','LUBRIFICACAO','ARREFECIMENTO','DIRECAO','ESTERCO','ADMISSAO','ESCAPAMENTO','IMPLEMENTO','CACAMBA','ESTRUTURA','MONITORAMENTO','PREVENTIVA'])].sort();
function expand(value){const raw=norm(value),changes=[];const expanded=raw.split(' ').map(t=>{if(!Object.hasOwn(abbreviations,t))return t;let v=abbreviations[t];changes.push(t+' → '+v);return v}).join(' ');return {text:expanded,changes:[...new Set(changes)]}}
const negation=/\b(?:SEM|AUSENCIA DE|NAO APRESENTA|NAO APRESENTOU|NAO CONSTATADO|NAO IDENTIFICADO|NAO HA)\s+(?:EVIDENCIA DE\s+|SINAIS DE\s+)?(VAZAMENTO|VAZAMENTOS|TRINCA|TRINCAS|FOLGA|FOLGAS|RUIDO|RUIDOS|VIBRACAO|DESGASTE|FALHA|FALHAS|DEFEITO|DEFEITOS|AVARIA|AVARIAS|CONTAMINACAO|LIMALHAS?)\b/g;
function symptomText(s){let excluded=[];let positive=s.replace(negation,(m)=>{excluded.push(m);return ' '});return {positive,excluded}}
let fuse=null;
function suggestions(value,FuseCtor,limit=8){if(!FuseCtor)return [];if(!fuse)fuse=new FuseCtor(glossary,{includeScore:true,threshold:0.27,ignoreLocation:true,minMatchCharLength:4});const out=[];for(const token of new Set(expand(value).text.split(' '))){if(token.length<5||/\d/.test(token)||glossary.includes(token))continue;let hits=fuse.search(token,{limit:2});for(let h of hits){let word=String(h.item);if(Math.abs(word.length-token.length)>2)continue;out.push({token,suggestion:word,score:h.score??1})}}return out.sort((a,b)=>a.score-b.score).slice(0,limit)}
const reviewFields=['nature','system','component','symptom','intervention'];
function review(row,changes,reason){const justification=String(reason??'').trim();if(!justification)throw Error('Informe a justificativa técnica.');let accepted={};for(let k of reviewFields){if(!Object.hasOwn(changes,k))continue;let v=String(changes[k]??'').trim();if(!v||v.length>120)throw Error('Classificação inválida: '+k);if(v!==row[k])accepted[k]=v}if(!Object.keys(accepted).length)throw Error('Nenhuma alteração de classificação.');let original=row.reviewOriginal||Object.fromEntries([...reviewFields,'confidence','rule'].map(k=>[k,row[k]]));return {...row,...accepted,reviewOriginal:original,reviewReason:justification,reviewAt:new Date().toISOString(),reviewed:true,confidence:'Revisão humana',rule:'Revisão humana justificada'}}
function restore(row){if(!row.reviewed||!row.reviewOriginal)return row;const result={...row,...row.reviewOriginal};for(let k of ['reviewOriginal','reviewReason','reviewAt','reviewed'])delete result[k];return result}
function stemGroups(rows,stem){const groups=new Map();for(let row of rows){const seen=new Set();for(let term of expand(row.description).text.split(' ')){if(term.length<4||/\d/.test(term)||['PARA','COMO','PELO','PELA','ESTA','TESTE','BACKLOG'].includes(term))continue;const root=stem(term.toLowerCase());if(!root)continue;if(!groups.has(root))groups.set(root,{root,count:0,terms:new Set()});let group=groups.get(root);group.terms.add(term);if(!seen.has(root)){group.count++;seen.add(root)}}}return [...groups.values()].sort((a,b)=>b.count-a.count||a.root.localeCompare(b.root)).slice(0,100).map(x=>({root:x.root,count:x.count,terms:[...x.terms].sort().slice(0,15).join(' · ')}))}
g.SAPSemantic={expand,symptomText,suggestions,stemGroups,review,restore,reviewFields,glossary};
})(globalThis);

/* SAP History Intelligence: regras genéricas; nenhuma base incorporada. */
(function(g){'use strict';
const text=v=>String(v??'').trim(),norm=v=>text(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim(),day=86400000;
const fields={id:['Ordem','Nº ordem','Número da ordem'],description:['Texto breve','Texto breve da ordem','Descrição'],type:['Tipo de ordem'],activity:['Tipo atividad.manut.','Tipo de atividade de manutenção'],entry:['Data de entrada','Criado em'],planned:['Início programado','Data-base do início'],plannedEnd:['Data-base do fim'],released:['Data liberação real'],closed:['Data de conclusão'],actualStart:['Dta.início real','Data de início real'],actualEnd:['Data fim real da ordem'],modified:['Data de modif.mestre ordens'],equipment:['Equipamento','equipamento_sap'],sort:['Campo de ordenação','Campo ordenação','campo_ordenacao','tag'],object:['Denominação do objeto técnico','Descrição do objeto técnico','objeto_tecnico'],fl:['Local de instalação','local_instalacao'],flLabel:['Denominação do loc.instalação','Descrição do local de instalação'],sys:['Status do sistema'],usr:['Status usuário','Status do usuário'],priority:['Prioridade'],priorityText:['Texto prioridade'],planner:['Grupo planej.'],workCenter:['CenTrabalho princ.','Centro de trabalho'],note:['Nota'],plan:['Plano de manutenção'],costPlan:['Custos totais plan.','Total planejado','Custos totais planejados'],costReal:['Custos tot.reais','Total real','Custos totais reais'],currency:['Moeda','Moeda da ordem','Moeda do objeto'],assembly:['Denominação do conjunto'],parent:['Ordem superior','Ordem principal']};
const aliases=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.map(norm)]));
function columns(headers){let h=headers.map(norm);return Object.fromEntries(Object.entries(aliases).map(([k,v])=>[k,v.map(x=>h.indexOf(x)).filter(i=>i>=0)]))}
function headerIndex(m){for(let i=0;i<Math.min(m.length,30);i++){let c=columns(m[i]||[]);if(c.id.length&&c.description.length&&c.type.length)return i}return -1}
function number(v){if(v==null||text(v)==='')return null;if(typeof v==='number')return Number.isFinite(v)?v:null;let s=text(v).replace(/\s/g,'').replace(/^\((.*)\)$/,'-$1').replace(/^(.+)-$/,'-$1');if(s.includes(',')&&s.includes('.'))s=s.lastIndexOf(',')>s.lastIndexOf('.')?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');else if(s.includes(','))s=s.replace(',','.');if(!/^[+-]?\d+(?:\.\d+)?$/.test(s))return null;let n=Number(s);return Number.isFinite(n)?n:null}
function date(v){if(v instanceof Date&&!isNaN(v))return v.toISOString().slice(0,10);let s=text(v);if(/^\d{5}(?:\.\d+)?$/.test(s)){let n=Number(s);if(n>=20000&&n<=100000)return new Date(Date.UTC(1899,11,30)+Math.floor(n)*day).toISOString().slice(0,10)}let m=s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:$|[ T])/),y,mo,d;if(m){[,y,mo,d]=m}else{m=s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?:$|[ T])/);if(!m)return '';[,d,mo,y]=m}let a=new Date(Date.UTC(+y,+mo-1,+d));return a.getUTCFullYear()===+y&&a.getUTCMonth()===+mo-1&&a.getUTCDate()===+d?a.toISOString().slice(0,10):''}
// TAG is the operational identity, never the six digits of an unrelated SAP ID.
const extractTags=value=>[...new Set((Array.isArray(value)?value:[value]).flatMap(v=>Array.from(text(v).matchAll(/(?:^|[^A-Z0-9])(\d{3})\s*[-‐‑‒–—−]\s*(\d{3})(?![A-Z0-9])/gi),m=>m[1]+'-'+m[2])))];
const identityFields={sort:'Campo de ordenação',equipment:'Equipamento',object:'Descrição do Objeto Técnico',fl:'Local de instalação',flLabel:'Descrição do local de instalação'};
function identity(values,supplemental=[]){
 const primary=Object.entries(identityFields).slice(0,4).map(([k,source])=>({source,tags:extractTags(values[k])})).filter(x=>x.tags.length);
 const label=extractTags(values.flLabel), secondary=[...(label.length?[{source:identityFields.flLabel,tags:label}]:[]),...supplemental.map(x=>({source:x.source,tags:extractTags(x.tags)})).filter(x=>x.tags.length)];
 const evidence=[...primary,...secondary],all=[...new Set(evidence.flatMap(x=>x.tags))],sort=primary.find(x=>x.source===identityFields.sort);
 const direct=[...new Set(primary.flatMap(x=>x.tags))],fallback=[...new Set(secondary.flatMap(x=>x.tags))];
 // Explicit unique sort field prevails. Without it, the other explicit fields must agree.
 // Do not use a catalogue to silently resolve conflicting explicit TAGs.
 const t=sort?.tags.length===1?sort.tags[0]:direct.length===1?direct[0]:!direct.length&&fallback.length===1?fallback[0]:'';
 const source=t?(sort?.tags.includes(t)?sort.source:(direct.length?primary:secondary).filter(x=>x.tags.includes(t)).map(x=>x.source).join(' + ')):'';
 const detail=evidence.map(x=>x.source+': '+x.tags.join(' / ')).join('; ');
 return {t,source,candidates:all,conf:all.length>1?'Identidade conflitante: '+detail:'',evidence:detail};
}
function identityValue(values){const present=values.filter(v=>text(v)!=='');if(present.length<=1)return present[0]??'';const tagged=present.filter(v=>extractTags(v).length);return tagged.length?[...new Set(tagged.map(text))].join(' ; '):present[0]??'';}
const tag=s=>{const a=extractTags(s);return a.length===1?a[0]:'';};
const familyRules=[['Perfuração',/\b(PERFURATRIZ|DR410I?|DI650I?|MD6250)\b/],['Escavadeira',/\b(ESCAVADEIRA|6030|395)\b/],['Caminhão articulado',/\b(ARTICULADO|730|740|745)\b/],['Caminhão fora de estrada',/\b(777[A-Z]?|FORA DE ESTRADA)\b/],['Motoniveladora',/\b(MOTONIVELADORA|MOTOR GRADER)\b/],['Carregadeira',/\b(CARREGADEIRA|980[A-Z]?|966[A-Z]?|992[A-Z]?)\b/],['Trator de esteiras',/\b(TRATOR DE ESTEIRAS|D(?:[4-9]|10|11)[A-Z]*)\b/],['Gerador',/\bGERADOR/],['Linha leve',/\b(CAMINHONETE|PICKUP|HILUX|RANGER|ONIBUS|VAN)\b/]];
const systems=[['Admissão / ar do motor',/\b(FILTROS? (?:DE )?AR(?: DO MOTOR)?|ADMISSAO|TURBO|INTAKE)\b/],['Cabine / climatização',/\b(AR COND(?:ICIONADO)?|FILTRO (?:DE )?CABINE|CABINE|EVAPORADOR|CLIMATIZACAO|COMPRESSOR A C|RETROVISOR|PARABRISA)\b/],['Material rodante',/\b(MATERIAL RODANTE|DODANTE|ESTEIRAS?|ROLETES?|SAPATAS?(?! (?:DE )?FREIO)|RODA GUIA|RODA MOTRIZ|RODA DENTADA|TRACK|IDLER|CORRENTE DE ESTEIRA)\b/],['Implementos / FPS',/\b(CACAMBA|CONCHA|IMPLEMENTOS?|CAPAS? DE UNHAS?|DENTES?|ENTREDENTES?|ADAPTADORES?|LAMINA|FPS|BORDA CORTANTE|CANTO DE LAMINA)\b/],['Pneus / rodas',/\b(PNEUS?|AROS?|CALIBRAGEM|RODA DIANTEIRA|RODA TRASEIRA|RODIZIO|BORRACHARIA|MANCHAO|RECAPAGEM)\b/],['Combustível',/\b(COMBUSTIVEL|INJETOR(?:ES)?|FILTRO (?:DE )?COMBUSTIVEL|SEPARADOR DE AGUA)\b/],['Arrefecimento',/\b(ARREFECIMENTO|RADIADOR|VENTOINHA|BOMBA D AGUA|BOMBA DAGUA|BOMBA DE AGUA|COOLANT)\b/],['Freios',/\b(FREIOS?|FRENAGEM|PASTILHA DE FREIO)\b/],['Direção',/\b(DIRECAO|ESTERCO|ESTERCAMENTO)\b/],['Transmissão / trem de força',/\b(TRANSMISSAO|DIFERENCIAL|CONVERSOR|COMANDO FINAL|REDUTOR|EMBREAGEM|CARDAN|TREM DE FORCA)\b/],['Lubrificação central',/\b(SISTEMA (?:DE )?LUBRIFICACAO|SIST(?:EMA)? (?:DE )?LUB|BOMBA DE GRAXA|LUBRIFICACAO CENTRAL|SISTEMA DE GRAXA|CENTRAL DE GRAXA)\b/],['Hidráulico',/\b(HIDRAULIC[AO]S?|CILINDROS?(?! (?:DE |DO )?(?:FREIO|MOTOR|GAS|NITROGENIO|OXIGENIO))|BOMBA HIDRAULICA|MOTOR HIDRAULICO|JOYSTICK|LINHA PILOTO)\b/],['Elétrico / eletrônico',/\b(ELETRIC[AO]S?|ELETRONIC[AO]S?|BATERIAS?|ALTERNADOR|MOTOR DE PARTIDA|SEM PARTIDA|CHICOTES?|SENSORES?|CONECTORES?|FAROIS|FAROL|LAMPADAS?|SOLENOIDE|ECM|ILUMINACAO|FUSIVEIS|FUSIVEL|RELE|CHAVE GERAL|SIRENE DE RE|BANDEIROLA)\b/],['Motor diesel',/\b(MOTOR DIESEL|MOTOR\b(?! HIDRAULIC[AO]| DE PARTIDA| ELETRIC[AO]| DE GIRO| DE TRACAO| DE LIMPADOR| DO LIMPADOR)|ESCAPAMENTO|CABECOTE|CARTER)\b/],['Suspensão',/\b(SUSPENSAO|AMORTECEDOR(?:ES)?)\b/],['Pós-tratamento / emissões',/\b(ARLA(?: 32)?|ADBLUE|POS TRATAMENTO|DPF|SCR)\b/],['Segurança / proteção',/\b(CINTO DE SEGURANCA|SUPRESSAO (?:DE )?INCENDIO|EXTINTOR(?:ES)?|SISTEMA (?:DE )?INCENDIO)\b/],['Perfuração / ar comprimido',/\b(MASTRO DE PERFURACAO|CABECOTE DE PERFURACAO|COMPRESSOR DE AR|AR COMPRIMIDO|PERFURACAO)\b/],['Estrutura / acesso',/\b(ESTRUTURA|CHASSI|ESCADA|CORRIMAO|GUARDA CORPO|PORTA|PROTECAO)\b/]];
const symptoms=[['Vazamento',/\bVAZ[A-Z]*\b/],['Trinca / fratura',/\b(TRINC[A-Z]*|FRATUR[A-Z]*|QUEBR[A-Z]*)\b/],['Desgaste',/\b(DESGAST[A-Z]*|ABRAS[A-Z]*)\b/],['Folga',/\bFOLG[A-Z]*\b/],['Pressão / força insuficiente',/\b(BAIXA PRESSAO|SEM PRESSAO|PERDA DE FORCA)\b/],['Nível insuficiente',/\b(BAIXO NIVEL|NIVEL (?:DE )?(?:OLEO|GRAXA|FLUIDO|AGUA) BAIXO|RESERVATORIO BAIXO)\b/],['Temperatura elevada',/\b(SUPERAQUEC[A-Z]*|TEMPERATURA ALTA|ALTA TEMPERATURA)\b/],['Ruído / vibração',/\b(RUIDO|VIBRACAO|BARULHO)\b/],['Falha funcional / alarme',/\b(FALHA|AVARIA|DEFEITO|DANIFIC[A-Z]*|NAO FUNC[A-Z]*|INOPERANTE|SEM PARTIDA|SEM FUNCIONAMENTO|ALARME|QUEIMAD[A-Z]*|FURAD[AO]S?|ESTOURAD[AO]S?|DEFICIENTE|INSUFICIENCIA|NAO DEU NA PARTIDA|NAO DA PARTIDA)\b/],['Contaminação',/\b(CONTAMIN[A-Z]*|LIMALHAS?|POEIRA)\b/]];
const actions=[['Inspeção / diagnóstico',/\b(INSPEC[A-Z]*|DIAGNOSTIC[A-Z]*|AVALI[A-Z]*|VERIFIC[A-Z]*|TESTES?|CHECKLIST|CHECK LIST)\b/],['Substituição',/\b(TROC[A-Z]*|SUBSTITU[A-Z]*)\b/],['Reparo / correção',/\b(REPAR[A-Z]*|CORRIG[A-Z]*|CORRECAO|RECUPER[A-Z]*|REFORM[A-Z]*|CONSERT[A-Z]*|RETIFIC[A-Z]*)\b/],['Ajuste / reaperto',/\b(AJUST[A-Z]*|REGUL[A-Z]*|REAPERT[A-Z]*|ALINH[A-Z]*)\b/],['Solda / fabricação',/\b(SOLD[A-Z]*|FABRIC[A-Z]*|CONFECC[A-Z]*)\b/],['Montagem / instalação',/\b(MONT[A-Z]*|INSTAL[A-Z]*|APLICAC[A-Z]*|APLICAR)\b/],['Pintura / tratamento superficial',/\b(PINTURA|PINTAR)\b/],['Rodízio / calibragem',/\b(RODIZIO|CALIBR[A-Z]*)\b/],['Lubrificação / limpeza',/\b(LUBRIFIC[A-Z]*|LAV[A-Z]*|LIMP[A-Z]*|RE?ABASTEC[A-Z]*|ABASTEC[A-Z]*|COMPLET[A-Z]*)\b/]];
const components=[['Alternador',/\bALTERNADOR\b/],['Motor de partida',/\bMOTOR DE PARTIDA\b/],['Bateria',/\bBATERIAS?\b/],['Radiador',/\bRADIADOR\b/],['Rolete',/\bROLETES?\b/],['Roda-guia',/\bRODA GUIA\b/],['Borda cortante',/\bBORDA CORTANTE\b/],['Dente',/\bDENTE[S]?\b/],['Injetor',/\bINJETOR(?:ES)?\b/],['Comando final',/\bCOMANDO FINAL\b/],['Mangueira',/\bMANGUEIR[A-Z]*\b/],['Cilindro',/\bCILINDR[A-Z]*\b/],['Bomba',/\bBOMB[A-Z]*\b/],['Válvula',/\bVALVUL[A-Z]*\b/],['Filtro',/\bFILTR[A-Z]*\b/],['Sensor',/\bSENSOR[A-Z]*\b/],['Chicote',/\bCHICOT[A-Z]*\b/],['Vedação',/\b(RETENTOR|VEDACAO|ORING|O RING)\b/],['Rolamento',/\bROLAMENT[A-Z]*\b/],['Pino / bucha',/\b(PINO|BUCHA)\b/],['Pneu',/\bPNEU[A-Z]*\b/],['Esteira',/\bESTEIR[A-Z]*\b/]];
const matches=(rules,s)=>rules.filter(([,rx])=>rx.test(s)).map(([n])=>n);
function classify(desc,type,activity,plan,assembly){const expanded=g.SAPSemantic?.expand(desc)||{text:norm(desc),changes:[]},s=expanded.text,neg=g.SAPSemantic?.symptomText(s)||{positive:s,excluded:[]},sys=matches(systems,s).filter(k=>k!=='Motor diesel'||!/\b(?:FILTRO (?:DE )?AR|FILTRO AR MOTOR|ADMISSAO|TURBO)\b/.test(s)||/\b(?:MOTOR DIESEL|CABECOTE|CARTER|ESCAPAMENTO)\b/.test(s)),sy=matches(symptoms,neg.positive),iv=matches(actions,s),cp=matches(components,s),fa=sys.length?[]:matches(systems,g.SAPSemantic?.expand(assembly).text||norm(assembly));let nature='Não classificada',rule='Sem evidência suficiente';let routine=/\b(PREVENTIV[A-Z]*|CHECKLIST|CHECK LIST|LUBRIFICACAO ROTINEIRA|LAVAGEM|ABASTECIMENTO|PM \d+)\b|^PM\b/.test(s),monitor=/\b(SOS|COLETA DE OLEO|ANALISE DE OLEO|MONITOR[A-Z]*|PREDITIV[A-Z]*)\b/.test(s),inspect=/\b(INSPEC[A-Z]*|DIAGNOSTIC[A-Z]*|AVALI[A-Z]*|VERIFIC[A-Z]*|TESTES?)\b/.test(s),support=/\b(REQUISICAO|RESERVA|APONTAMENTO|CADASTRO|DOCUMENTACAO|PROGRAMACAO|PLANEJAMENTO|ORCAMENTO)\b/.test(s),project=/\b(RETROFIT|MELHORIA|MODIFICACAO|PROJETO|ADEQUACAO)\b/.test(s),bl=/^(BL|BACKLOG|BKL|XBL|BLK)\b/.test(s),corrective=/\bCORRETIV[AO]S?\b/.test(s)&&!/\b(?:SEM|NAO) CORRETIV[AO]S?\b/.test(s),maintenance=/\bMANUTENCAO\b/.test(s),preventive=type==='PM02'&&text(activity).padStart(3,'0')==='002';if(monitor){nature='Monitoramento de condição';rule='Texto SOS / monitoramento'}else if(routine||plan||preventive){nature='Sistemática / preventiva';rule=routine?'Texto de rotina':plan?'Plano informado':'PM02 + 002 (regra provisória)'}else if(inspect){nature='Inspeção / diagnóstico';rule='Verbo de inspeção'}else if(project){nature='Projeto / melhoria';rule='Texto de projeto'}else if(support&&!sy.length&&!iv.length){nature='Apoio';rule='Texto administrativo'}else if(sy.length){nature='Indício de falha';rule='Sintoma explícito'}else if(corrective){nature='Corretiva declarada';rule='Texto corretivo explícito; não prova falha'}else if(bl||iv.length||maintenance){nature='Intervenção técnica';rule=bl?'Prefixo backlog; não prova falha':maintenance&&!iv.length?'Manutenção declarada, escopo não especificado':'Ação sem sintoma explícito'}return {normalizedDescription:s,abbreviations:expanded.changes,negatedSymptoms:neg.excluded,nature,rule,system:sys.length===1?sys[0]:sys.length>1?'Múltiplos sistemas':fa.length===1?fa[0]:'Não identificado',systemCandidates:sys.length?sys:fa,symptom:sy[0]||'Não informado',symptoms:sy,intervention:iv[0]||'Não informada',interventions:iv,component:cp.length===1?cp[0]:cp.length>1?'Múltiplos componentes':'Não identificado',componentCandidates:cp,confidence:sys.length===1?'Texto explícito':sys.length>1?'Ambígua':fa.length===1?'Conjunto informado':'Insuficiente',conflict:!!((routine||plan||preventive||monitor||inspect)&&sy.length)||!!(corrective&&(routine||preventive||plan))}}
function status(s){let t=norm(s).split(' ');if(t.includes('NEXE')||t.includes('CANC'))return 'Não executada / cancelada';if(t.includes('ENCE'))return 'Encerrada (ENCE)';if(t.includes('ENTE'))return 'Encerrada tecnicamente (ENTE)';if(t.includes('LIB'))return t.includes('MOME')?'Liberada com MOME':'Liberada';if(t.includes('ABER'))return 'Aberta';return 'Indefinida'}
function read(m,source='Arquivo'){let h=headerIndex(m);if(h<0)return null;let c=columns(m[h]),rows=[],audit={source,header:h+1,read:0,noOrder:0,costMismatch:0,fields:Object.keys(c).filter(k=>c[k].length),missing:Object.keys(c).filter(k=>!c[k].length)};for(let i=h+1;i<m.length;i++){let line=m[i]||[];if(!line.some(v=>text(v)!==''))continue;audit.read++;const get=k=>c[k].map(j=>line[j]).find(v=>text(v)!=='')??'';let id=text(get('id'));if(!/^\d+$/.test(id)||/^0+$/.test(id)){audit.noOrder++;continue}let r={id,source,line:i+1};for(let k of Object.keys(c))if(k!=='id')r[k]=text(get(k));for(let k of ['entry','planned','plannedEnd','released','closed','actualStart','actualEnd','modified'])r[k]=date(get(k));for(let k of ['costPlan','costReal']){let nums=c[k].map(j=>number(line[j])).filter(v=>v!==null);r[k]=nums[0]??null;if(nums.some(v=>Math.abs(v-nums[0])>0.005)){r.costConflict=true;audit.costMismatch++}}const ident=identity(Object.fromEntries(Object.keys(identityFields).map(k=>[k,c[k].map(j=>line[j])])));r.tag=ident.t;r.identitySource=ident.source;r.identityCandidates=ident.candidates;r.identityEvidence=ident.evidence;r.identityConflict=!!ident.conf;r.asset=r.tag||(r.identityConflict?'Sem ativo':r.equipment?'EQ '+r.equipment:r.fl||'Sem ativo');r.assetLabel=r.tag||r.asset;r.family=familyRules.find(([,rx])=>rx.test(norm(r.object+' '+r.flLabel)))?.[0]||'Não identificada';r.activity=r.activity?r.activity.padStart(3,'0'):'';r.stage=status(r.sys);Object.assign(r,classify(r.description,r.type,r.activity,r.plan,r.assembly));rows.push(r)}return {rows,audit}}
function merge(batches){let map=new Map(),duplicates=0,conflicts=0;for(let b of batches)for(let r of b.rows){let k=r.id.replace(/^0+/,''),old=map.get(k);if(old){duplicates++;if(['description','costReal','costPlan','sys','usr','equipment','entry'].some(k=>old[k]!==r[k]))conflicts++;if((old.modified||'')>(r.modified||''))continue}map.set(k,r)}return {rows:[...map.values()],duplicates,conflicts,audits:batches.map(b=>b.audit)}}
function group(rows,key,metric='count'){let m=new Map();for(let r of rows){let k=(typeof key==='function'?key(r):r[key])||'Não informado',v=metric==='count'?1:r[metric];if(v==null||!Number.isFinite(v))continue;m.set(k,(m.get(k)||0)+v)}return [...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))}
function tokens(rows){let m=new Map(),stop=new Set('PARA COM SEM DOS DAS DE DA DO EM NO NA OS AS POR AO AOS NAS NOS UMA UM QUE MAIS BL PM SOS'.split(' '));for(let r of rows)for(let w of new Set(norm(r.description).split(' ').filter(w=>w.length>=3&&!stop.has(w)&&!/\d/.test(w))))m.set(w,(m.get(w)||0)+1);return [...m].sort((a,b)=>b[1]-a[1]).slice(0,30)}
function recurrence(rows,df='entry',window=30){let m=new Map(),out=[];for(let r of rows){if(r.nature!=='Indício de falha'||r.stage==='Não executada / cancelada'||r.asset==='Sem ativo'||r.identityConflict||['Não identificado','Múltiplos sistemas'].includes(r.system)||!r[df])continue;let k=JSON.stringify([r.asset,r.system,r.symptom]);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}for(let a of m.values()){a.sort((x,y)=>x[df].localeCompare(y[df])||x.id.localeCompare(y.id));for(let i=1;i<a.length;i++){let n=(Date.parse(a[i][df])-Date.parse(a[i-1][df]))/day;if(n<=window)out.push({asset:a[i].assetLabel,system:a[i].system,symptom:a[i].symptom,previous:a[i-1].id,order:a[i].id,days:n,date:a[i][df]})}}return out.sort((a,b)=>b.date.localeCompare(a.date))}
g.SAPAnalytics={read,merge,group,tokens,recurrence,date,number,classify,status,fields,norm,headerIndex,extractTags,identity,identityFields,identityValue,tag};
})(globalThis);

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
/* Motor puro: apenas objetos em memória, sem acesso a arquivos, rede ou Sheets. */
var HI = (() => {
  const A=globalThis.SAPAnalytics, R=globalThis.SAPRelations;
  const txt=v=>String(v??'').trim(), n=A.norm, id=v=>R.key(v), num=A.number, date=v=>A.date(v);
  const tag=A.tag;
  const distinct=a=>[...new Set(a.filter(Boolean))], known=s=>s&&!/^N[AÃ]O (IDENTIFICAD|INFORMAD|CLASSIFICAD)/i.test(s)&&!/^M[ÚU]LTIPLOS/i.test(s);
  const yes=v=>['X','SIM','TRUE','1','VERDADEIRO'].includes(n(v));
  const no=v=>['NAO','FALSE','0','FALSO'].includes(n(v));
  const hit=(text,term)=>(' '+n(text)+' ').includes(' '+n(term)+' ');
  const push=(m,k,v)=>{if(!k)return;if(!m.has(k))m.set(k,[]);m.get(k).push(v)};
  const rows=matrix=>{if(!matrix?.length)return [];const h=matrix[0].map(n);return matrix.slice(1).filter(r=>r.some(v=>txt(v))).map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]??''])))};
  const g=(r,...keys)=>keys.map(k=>r[n(k)]).find(v=>txt(v)!=='')??'';
  const uniqueMap=(list,key)=>{let m=new Map();for(const x of list)push(m,key(x),x);return m};
  const day=86400000, diff=(a,b)=>a&&b?(Date.parse(a)-Date.parse(b))/day:null;
  const activeSOS=r=>/^(PENDENTE|EM ANDAMENTO|EM EXECUCAO|PROGRAMAD|AGUARDANDO)/.test(n(g(r,'status_operacional')));
  const levels=v=>{let s=n(v);return /NENHUMA ACAO NECESSARIA|VERDE|NORMAL|SATISFATORIO|\bGREEN\b/.test(s)?'Verde':/VERMELH|CRITIC|SEVER|URGENT|ACAO NECESSARIA|\bRED\b/.test(s)?'Vermelho':/AMAREL|ATENCAO|ALERTA|MONITORAR|\bYELLOW\b/.test(s)?'Amarelo':'Indefinida'};
  const schema={
    PAINEL_ATIVOS:['TAG','Equipamento SAP','Família / criticidade SOS','Categoria SOS','Criticidade Componentes','Frota PM','Frota Componentes','Descrição','Conflito cadastro','Último HM','Data HM','Origem HM','Próxima PM HM','Horas até PM (na leitura)','PM situação na leitura','Componentes com referência','Componentes >=100% (estimativa incl.)','Componentes >=100% presumidos/estimados','SOS vermelhos ativos','SOS amarelos ativos','SOS pendências indefinidas','OS históricas','OS com indício de falha','OS sem sistema','Custo real SAP informado','OS com custo informado','Data sincronização'],
    SISTEMAS_ATIVOS:['TAG','Família / criticidade SOS','Frota PM','Sistema','Ordens','Encerradas SAP','Indício de falha','Repetições em 30d (indícios)','Custo SAP informado','Ordens com custo','MB24 com redução positiva (OS)','SOS vermelhos ativos','SOS amarelos ativos','Componentes >=100%','Data sincronização'],
    FATO_OS:['Ordem','Nota(s)','TAG','Equipamento SAP','Família / criticidade atual SOS','Frota atual PM','Data entrada/base','Data conclusão','Tipo SAP','Atividade SAP','Status SAP','Texto OS','Natureza','Sistema','Componente','Intervenção','Sintoma','Causa','Confiança sistema','Evidência e restrições','Material reduzido linhas','Reserva aberta linhas','Custo real SAP','Conflito','Repetição indício 30d','Origem OS','Local instalação SAP','Referências FMEA para investigar'],
    DIM_COMPONENTES:['Componente ID','TAG','Local ID','Sistema candidato','Tipo componente','PN','Vida referência h','Horas ciclo calculadas','Vida consumida (fração)','Horímetro presumido','Vida estimada','Métrica em','Status','Aplicação atual'],
    SOS_CONTEXTO:['SOS ID','TAG','Data amostra','Sistema','Componente','Gravidade','Status operacional','Nota SAP','Ordem SAP','Fonte','Pendência ativa'],
    SAP_ORDENS:['Ordem','Nota','Campo de ordenação','Equipamento','Texto breve','Tipo de ordem','Tipo atividad.manut.','Data de entrada','Data de conclusão','Status do sistema','Custos tot.reais','Local de instalação','Denominação do loc.instalação','Denominação do conjunto','Plano de manutenção','Denominação do objeto técnico'],
    SAP_NOTAS:['Nota','Ordem','Campo de ordenação','Equipamento','Descrição','Tipo de nota','Data da nota','Status do sistema','Local de instalação','Denominação do conjunto','Denominação do objeto técnico','Denominação do loc.instalação'],
    SAP_RESERVAS:['Nº reserva','Item da reserva','Ordem','Material','Texto breve material','Unid.medida básica','Qtd.necessária','Quantidade diferença','Quantidade reduzida','Item foi eliminado','Com registro final','Permitido movimento','Data da necessidade'],
    FMEA_REFERENCIAS:['ID','Sistema','Componente (opcional)','Sintoma','Mecanismo candidato','Evidência a obter','Fonte','Ativo'],
    MAPA_TERMOS:['Termo','Sistema','Componente','Frota PM (opcional)','Fonte','Ativo'],
    AUDITORIA:['Data processamento','Métrica','Valor','Observação'],
    LEIA_ME:['Assunto','Instrução']
  };
  const terms=[
    ['BOMBA DE DIRECAO','Direção','Bomba de direção'],['CILINDRO DIRECAO','Direção','Cilindro de direção'],['ACUMULADOR DE FREIO','Freios','Acumulador de freio'],['DISCO DE FREIO','Freios','Disco de freio'],['VALVULA DE FREIO','Freios','Válvula de freio'],['MOTOR DE GIRO','Hidráulico','Motor de giro'],['BOMBA DE GIRO','Hidráulico','Bomba de giro'],['BOMBA PILOTO','Hidráulico','Bomba piloto'],['BOMBA PRINCIPAL HIDRAULICA','Hidráulico','Bomba principal'],['FILTRO RETORNO HIDRAULICO','Hidráulico','Filtro de retorno'],['CILINDRO DA LANCA','Hidráulico','Cilindro da lança'],['CILINDRO DA CACAMBA','Hidráulico','Cilindro da caçamba'],['COMANDO FINAL','Transmissão / trem de força','Comando final'],['CONVERSOR DE TORQUE','Transmissão / trem de força','Conversor de torque'],['BOMBA TRANSMISSAO','Transmissão / trem de força','Bomba de transmissão'],['FILTRO TRANSMISSAO','Transmissão / trem de força','Filtro de transmissão'],['COROA E PINHAO','Transmissão / trem de força','Diferencial'],['BUCHA DE ESTEIRA','Material rodante','Bucha de esteira'],['ROLETE INFERIOR','Material rodante','Rolete inferior'],['ROLETE SUPERIOR','Material rodante','Rolete superior'],['SAPATA DE ESTEIRA','Material rodante','Sapata de esteira'],['RODA GUIA','Material rodante','Roda-guia'],['BOMBA DE ALIMENTACAO','Combustível','Bomba de alimentação'],['FILTRO SEPARADOR AGUA','Combustível','Separador de água'],['COLETOR DE ESCAPE','Motor diesel','Coletor de escape'],['BOMBA DE AGUA','Arrefecimento','Bomba de água'],['COLMEIA DO RADIADOR','Arrefecimento','Colmeia do radiador'],['COMPRESSOR DE AR','Perfuração / ar comprimido','Compressor de ar'],['CABECOTE DE PERFURACAO','Perfuração / ar comprimido','Cabeçote de perfuração'],['MOTOR DE PARTIDA','Elétrico / eletrônico','Motor de partida'],['COMPRESSOR AR CONDICIONADO','Cabine / climatização','Compressor A/C'],['SUPRESSAO DE INCENDIO','Segurança / proteção','Supressão de incêndio']
  ].map(x=>[...x,'','Taxonomia técnica inicial; validar com PCM','SIM']);
  const fmea=[
    ['FC-HOSE-001','Hidráulico','Mangueira','Vazamento','Perda de contenção ou óleo proveniente de outro ponto','Localizar a origem real do fluido; inspecionar roteamento/proteção e registrar condição','FMEA Database / causal-levels v1.3.12','SIM'],
    ['FC-HOSE-003','Hidráulico','Mangueira','Vazamento','Perda de estanqueidade em terminal ou conexão','Identificar interface e origem, consultar arranjo aplicável','FMEA Database / causal-levels v1.3.12','SIM'],
    ['FC-FD-001','Transmissão / trem de força','Comando final','Contaminação','Desgaste de contato ou contaminante circulante','Verificar tendência SOS, amostra representativa e inspeção conforme modelo','FMEA Database / causal-levels v1.3.12','SIM'],
    ['FC-COOL-001','Arrefecimento','','Temperatura elevada','Restrição de passagem de ar reduz troca térmica','Inspecionar pacote de arrefecimento e verificar condições de operação','FMEA Database / causal-levels v1.3.12','SIM'],
    ['FC-COOL-003','Arrefecimento','','Temperatura elevada','Fluxo de ar insuficiente por acionamento/comando do ventilador','Verificar acionamento, demanda e dados OEM','FMEA Database / causal-levels v1.3.12','SIM'],
    ['FC-TRACK-003','Material rodante','Roda-guia','Desgaste','Contato irregular ou desalinhamento','Medir condição física e comparar com critérios CTS da configuração','FMEA Database / causal-levels v1.3.12','SIM'],
    ['FC-TRACK-004','Material rodante','','Desgaste','Tensionamento incompatível com requisito real','Medir tensão/flecha pelo método OEM e registrar condições','FMEA Database / causal-levels v1.3.12','SIM']
  ];
  const help=[
    ['Objetivo','History Intelligence integrado. Uma linha por OS, um painel por ativo e outro por ativo/sistema.'],
    ['Conta','Importe esta base no Drive corporativo; o repositório não contém IDs nem dados SAP.'],
    ['Configuração','No Apps Script: HI_BASE_ID, HI_PM_ID, HI_COMPONENTS_ID, HI_SOS_ID nas Propriedades do script.'],
    ['Fontes','Somente leitura: PM Forecast (EQUIPAMENTOS, LEITURAS, HISTORICO_PM, KITS_PM, KITS_OLEO), Controle (Equipamentos, Locais_Instalacao, Componentes, Aplicacoes), SOS (config criticidade, SOS_DB, SOS_ARCHIVE, SAP_NOTAS_DB, SAP_OS_DB).'],
    ['SAP_ORDENS','Cole IW38/IW39 com cabeçalhos de origem (não acrescente a outro snapshot). Se vazia, consulta SAP_OS_DB do SOS.'],
    ['SAP_NOTAS','Cole IW29/backlog com cabeçalhos de origem. Se vazia, consulta SAP_NOTAS_DB do SOS.'],
    ['SAP_RESERVAS','Cole um snapshot MB24. Redução positiva é indício de movimentação no SAP, não comprovação de consumo físico.'],
    ['MAPA_TERMOS','Vocabulário técnico revisável. Somente associa termos específicos e frota quando preenchida. Não prova modo de falha ou causa.'],
    ['FMEA_REFERENCIAS','Hipóteses de investigação, não diagnóstico. Inspirado no FMEA Database e separação Sistema/Grupo/Subgrupo/Componente/Dano/Causa do P.O.R.C.A.R.I.A.; não são códigos SAP aprovados.'],
    ['Criticidade','Preserve o rótulo atual do SOS e a classificação de Componentes como dimensões distintas. Não é classificação histórica nem RPN.'],
    ['PM','Horas até PM na data da última leitura válida; não extrapola para hoje. Leitura antiga deve ser verificada.'],
    ['Vida útil','Razão horas de ciclo calculadas / vida de referência; presumido/estimado explícito. Não é previsão de falha.'],
    ['SOS','Apenas pendências do SOS_DB para condição atual; archive só para vínculo exato histórico, com data compatível.'],
    ['Histórico','A natureza SAP, sintomas, escopo e sistema são independentes; não atribui causa sem investigação.'],
    ['Auditoria','A saída é utilizável somente quando AUDITORIA indica CONCLUÍDO. Se falhar, rode novamente após correção.'],
    ['Publicação','Deploy como usuário que acessa o app; acesso somente autorizado. Não publique anônimo.'],
  ];
  function build(input, asOf){
    const audit=[], log=(k,v,o='')=>audit.push([asOf,k,v,o]);
    const pm=rows(input.pm), ce=rows(input.ce), crit=rows(input.crit), readings=rows(input.readings), cpt=rows(input.cpt), loc=rows(input.loc), apps=rows(input.apps), ph=rows(input.ph), kits=rows(input.kits), oils=rows(input.oils), sos=rows(input.sos), arc=rows(input.arc), custom=rows(input.terms?.length>1?input.terms:[schema.MAPA_TERMOS,...terms]).filter(r=>yes(g(r,'Ativo')));
    const refs=rows(input.fmea?.length>1?input.fmea:[schema.FMEA_REFERENCIAS,...fmea]).filter(r=>yes(g(r,'Ativo')));
    const mapped=custom.map(r=>({term:n(g(r,'Termo')),fleet:n(g(r,'Frota PM (opcional)')),system:txt(g(r,'Sistema')),component:txt(g(r,'Componente'))})).filter(r=>r.term);
    const asset=new Map(), byEq=new Map(), byAtv=new Map(), byFL=new Map();
    function getAsset(t){if(!asset.has(t))asset.set(t,{t,eq:new Set(),conf:[],orders:0,fail:0,unknown:0,cost:0,costN:0,cr:0,cy:0,cu:0,compN:0,limit:0,limitEst:0});return asset.get(t)}
    function linkAsset(r, role){
      const t=tag(g(r,role==='COMP'?'Codigo_Ativo':'tag'));if(!t)return;
      const a=getAsset(t), eq=id(g(r,'Equipamento_SAP','equipamento_sap'));if(eq){a.eq.add(eq);if(!byEq.has(eq))byEq.set(eq,new Set());byEq.get(eq).add(t)}
      if(role==='COMP'){if(a.c) a.conf.push('duplicidade COMP');a.c=r;const k=txt(g(r,'Ativo_ID'));if(k){if(byAtv.has(k)&&byAtv.get(k)!==t)byAtv.set(k,'');else if(!byAtv.has(k))byAtv.set(k,t)} const fl=n(g(r,'Local_Instalacao_SAP'));if(fl){if(!byFL.has(fl))byFL.set(fl,new Set());byFL.get(fl).add(t)}}
      else if(role==='PM'){if(a.p)a.conf.push('duplicidade PM');a.p=r}
      else {if(a.s)a.conf.push('duplicidade criticidade SOS');a.s=r}
    }
    ce.forEach(r=>linkAsset(r,'COMP'));pm.forEach(r=>linkAsset(r,'PM'));crit.forEach(r=>linkAsset(r,'SOS'));
    const identityKeys=Object.keys(A.identityFields).map(k=>[k,A.fields[k].map(n)]);
    const identityValues=r=>Object.fromEntries(identityKeys.map(([k,keys])=>[k,keys.map(h=>r[h])]));
    const resolve=o=>A.identity(o.identity,[
      {source:'Cadastro · Equipamento SAP',tags:[...(byEq.get(o.eq)||[])]},
      {source:'Cadastro · Local de instalação',tags:[...(byFL.get(n(o.fl))||[])]}
    ]);
    function dims(a){return {family:txt(g(a?.s||{},'criticidade')),category:txt(g(a?.s||{},'categoria')),crit:txt(g(a?.c||{},'Criticidade')),fleet:txt(g(a?.p||{},'frota')),fleetComp:txt(g(a?.c||{},'Frota')),description:txt(g(a?.c||{},'Descricao_Ativo')||g(a?.p||{},'descricao'))}}
    for(const a of asset.values())if(a.eq.size>1)a.conf.push('SAP IDs divergentes');
    const hm=new Map();for(const r of readings){const t=tag(g(r,'tag')),d=date(g(r,'data_leitura')),h=num(g(r,'horimetro'));if(t&&d&&d<=asOf.slice(0,10)&&h!==null&&h>=0&&!yes(g(r,'anulada'))&&(!hm.has(t)||hm.get(t).d<d))hm.set(t,{d,h,source:txt(g(r,'origem'))})}
    const pmByOrder=uniqueMap(ph,r=>id(g(r,'ordem'))), localById=uniqueMap(loc,r=>txt(g(r,'Local_ID'))), appByComp=uniqueMap(apps,r=>txt(g(r,'Componente_ID'))), kitByCode=uniqueMap(kits.concat(oils),r=>id(g(r,'codigo_sap')));
    function classifyText(s,fleet){const normalized=' '+n(s)+' ',nf=n(fleet),explicit=mapped.filter(r=>normalized.includes(' '+r.term+' ')&&(!r.fleet||r.fleet===nf));if(explicit.length){const longest=Math.max(...explicit.map(r=>r.term.length)),use=explicit.filter(r=>r.term.length===longest);return {systems:distinct(use.map(r=>r.system)),components:distinct(use.map(r=>r.component)),mapped:true}}const c=A.classify(s,'','','','');return {systems:c.systemCandidates||[],components:c.componentCandidates||[]}}
    const cOut=[],cByAsset=new Map(),sysAgg=new Map(),sOut=[];
    function agg(t,s){const k=JSON.stringify([t,s||'Não identificado']);if(!sysAgg.has(k))sysAgg.set(k,{t,s:s||'Não identificado',orders:0,closed:0,fail:0,rep:0,cost:0,costN:0,mb:0,red:0,yellow:0,limit:0});return sysAgg.get(k)}
    for(const r of cpt){const ci=txt(g(r,'Componente_ID')),ati=txt(g(r,'Ativo_ID_Atual')),t=byAtv.get(ati),status=txt(g(r,'Status'));if(!t||!asset.has(t)||n(status)!=='INSTALADO')continue;const a=asset.get(t),d=dims(a),lid=txt(g(r,'Local_ID_Atual')),ls=localById.get(lid)||[],l=ls.length===1?ls[0]:{},kind=txt(g(r,'Tipo_Componente')),path=txt(g(l,'Caminho','Nome_Local')),pn=txt(g(r,'Part_Number')),system=classifyText(kind+' '+path,d.fleet).systems,reference=num(g(r,'Vida_Util_Referencia_h')),cycle=num(g(r,'Horas_Ciclo_Calculadas_h')),ratio=reference>0&&cycle!==null&&cycle>=0?cycle/reference:null,pres=yes(g(r,'Horimetro_Presumido')),est=yes(g(r,'Vida_Util_Estimada')),validApps=(appByComp.get(ci)||[]).filter(x=>txt(g(x,'Ativo_ID'))===ati&&txt(g(x,'Local_ID'))===lid&&!date(g(x,'Data_Remocao'))),current=validApps.length===1?txt(g(validApps[0],'Aplicacao_ID')):'';
      if(ratio!==null){a.compN++;if(ratio>=1){a.limit++;if(pres||est)a.limitEst++;agg(t,system.length===1?system[0]:'Não identificado').limit++}}
      cOut.push([ci,t,lid,system.length===1?system[0]:system.length?'Múltiplos sistemas':'Não identificado',kind,pn,reference,cycle,ratio,pres?'SIM':'NÃO',est?'SIM':'NÃO',date(g(r,'Metricas_Calculadas_Em')),status,current]);push(cByAsset,t,{ci,kind,pn,systems:system});
    }
    const indexedSOS=new Map(), bySOrder=new Map(),bySNote=new Map();
    for(const [source,list] of [['SOS_ARCHIVE',arc],['SOS_DB',sos]])for(const r of list){let k=txt(g(r,'sos_id'))||txt(g(r,'relatorio_laboratorio'));if(!k){log('SOS sem identificador',1,source);continue}indexedSOS.set(k,{r,source,k})}
    for(const {r,source,k} of indexedSOS.values()){
      const t=tag([g(r,'id_ativo'),g(r,'equipamento_normalizado')]),s=txt(g(r,'sistema_normalizado')),component=txt(g(r,'componente_normalizado','componente_original')),severity=levels(g(r,'gravidade')),dt=date(g(r,'data_amostra')),ord=id(g(r,'ordem_sap')),note=id(g(r,'nota_sap')),pending=source==='SOS_DB'&&activeSOS(r)&&!!g(r,'status_operacional'),status=txt(g(r,'status_operacional')),normSys=classifyText(s+' '+component,dims(asset.get(t)).fleet).systems,sys=normSys.length===1?normSys[0]:s;
      const record={t,sys,component,dt,ord,note,k};push(bySOrder,ord,record);push(bySNote,note,record);
      if(pending&&asset.has(t)){let a=asset.get(t);if(severity==='Vermelho'){a.cr++;agg(t,sys).red++}else if(severity==='Amarelo'){a.cy++;agg(t,sys).yellow++}else if(severity==='Indefinida')a.cu++}
      if(source==='SOS_DB')sOut.push([k,t,dt,sys,component,severity,status,note,ord,source,pending?'SIM':'NÃO']);
    }
    function extractOrders(mat,src){return rows(mat).map(r=>({id:id(g(r,'Ordem','ordem_sap')),note:id(g(r,'Nota','nota_sap')),identity:identityValues(r),eq:id(g(r,'Equipamento','equipamento_sap')),fl:txt(g(r,'Local de instalação','local_instalacao')),flLabel:txt(g(r,'Denominação do loc.instalação')),desc:txt(g(r,'Texto breve','texto_breve')),type:txt(g(r,'Tipo de ordem','tipo_ordem')),activity:txt(g(r,'Tipo atividad.manut.')),start:date(g(r,'Data de entrada','Data-base do início','data_base_inicio')),end:date(g(r,'Data de conclusão','data_conclusao')),status:txt(g(r,'Status do sistema','status_sistema')),cost:num(g(r,'Custos tot.reais','Total real','custos_reais')),assembly:txt(g(r,'Denominação do conjunto')),plan:txt(g(r,'Plano de manutenção')),src})).filter(r=>r.id)}
    const raw=rows(input.orders).length>0, rawNotes=rows(input.notes).length>0, orders=extractOrders(raw?input.orders:input.sosOrders,raw?'IW38/IW39':'SOS/SAP_OS_DB'), osMap=new Map(),dup=new Set();
    for(const o of orders){if(osMap.has(o.id)){dup.add(o.id);continue}osMap.set(o.id,o)}
    const notes=rows(rawNotes?input.notes:input.sosNotes).map(r=>({id:id(g(r,'Nota','nota_sap')),ord:id(g(r,'Ordem','ordem_sap')),identity:identityValues(r),eq:id(g(r,'Equipamento','equipamento_sap')),fl:txt(g(r,'Local de instalação','local_instalacao')),desc:txt(g(r,'Descrição','descricao_nota')),assembly:txt(g(r,'Denominação do conjunto')),dt:date(g(r,'Data da nota','data_nota'))})).filter(r=>r.id);
    for(const note of notes){const ident=resolve(note);note.t=ident.t;note.identityConflict=!!ident.conf;}
    const byNote=uniqueMap(notes,r=>r.id),byNoteOrder=uniqueMap(notes,r=>r.ord);
    const mbHeaders=(input.res?.[0]||[]).map(n),mbFlags=['Item foi eliminado','Com registro final','Permitido movimento'].every(x=>mbHeaders.includes(n(x)));
    const relationMB=R.read(input.res||[],'MB24');
    const res=relationMB?.role==='reservations'?relationMB.rows.map(r=>({order:id(r.order),reservation:id(r.reservation),item:r.item,code:id(r.material),desc:r.description,red:r.reduced,balance:r.balance,deleted:r.deleted==='X',final:r.final==='X',need:r.need,open:R.isOpen(r)})):rows(input.res).map(r=>({order:id(g(r,'Ordem')),reservation:id(g(r,'Nº reserva')),item:txt(g(r,'Item da reserva')),code:id(g(r,'Material')),desc:txt(g(r,'Texto breve material')),red:num(g(r,'Quantidade reduzida')),balance:num(g(r,'Quantidade diferença')),deleted:yes(g(r,'Item foi eliminado')),final:yes(g(r,'Com registro final')),need:date(g(r,'Data da necessidade'))}));const byRes=uniqueMap(res,r=>r.order);
    // Só aprende com ordens ANTERIORES com texto técnico inequívoco, por ativo/frota + código SAP.
    // Nunca propaga por semelhança de material nem usa a própria ordem/dia na calibração.
    const results=[],identityAudit=new Map(),last=new Map(),learn=new Map();let pendingLearn=[],learnedDay='';
    function learnKey(scope,k,code){return JSON.stringify([scope,k,code])}
    function train(scope,k,code,sys){if(!k||!code)return;const key=learnKey(scope,k,code);if(!learn.has(key))learn.set(key,new Map());const m=learn.get(key);m.set(sys,(m.get(sys)||0)+1)}
    function candidate(scope,k,code,min){const m=learn.get(learnKey(scope,k,code));if(!m||m.size!==1)return '';const [sys,count]=[...m.entries()][0];return count>=min?sys:''}
    const stageForTrain=s=>/^Encerrada/.test(A.status(s));
    const flCodes={DRTR:'Transmissão / trem de força',FID1:'Transmissão / trem de força',FID2:'Transmissão / trem de força',FDS2:'Transmissão / trem de força',RADI:'Arrefecimento',COSY:'Arrefecimento',HYSY:'Hidráulico',HOC2:'Hidráulico',UNCR:'Material rodante',TRAK:'Material rodante',MAST:'Perfuração / ar comprimido',ROHE:'Perfuração / ar comprimido',IMAT:'Implementos / FPS',BUCK:'Implementos / FPS',TIR4:'Pneus / rodas'};
    function flSystem(fl){if(!/^1412[- ]/.test(fl))return '';const parts=fl.split('-').slice(4).reverse();for(const x of parts)if(flCodes[x])return flCodes[x];return ''}

    for(const o of [...osMap.values()].sort((a,b)=>a.start.localeCompare(b.start)||a.id.localeCompare(b.id))){
      if(o.start!==learnedDay){const future=[];for(const x of pendingLearn){if(o.start&&x.end<o.start){train('TAG',x.t,x.code,x.sys);train('FROTA',x.fleet,x.code,x.sys)}else future.push(x)}pendingLearn=future;learnedDay=o.start}
      const ident=resolve(o), t=ident.t,a=t?getAsset(t):null,d=dims(a),conf=[],ev=[], candidates=[], components=[],noteIds=new Set(o.note?[o.note]:[]), c=A.classify(o.desc,o.type,o.activity,o.plan,o.assembly);
      ev.push('Identidade TAG: '+(t?t+' · '+ident.source:'não resolvida')+(ident.evidence?' ['+ident.evidence+']':''));identityAudit.set(ident.source||'Não resolvida',(identityAudit.get(ident.source||'Não resolvida')||0)+1);if(ident.conf)conf.push(ident.conf);if(dup.has(o.id))conf.push('OS duplicada: primeira linha mantida');if(a?.conf.length)conf.push(...a.conf);if(c.conflict)conf.push('Texto com natureza ou sintomas incompatíveis');
      let nature=c.nature,intervention=c.intervention,symptom=c.symptom;
      function evidence(source,ss,cc,rank){ss=distinct(ss);cc=distinct(cc);if(ss.length||cc.length){candidates.push({source,systems:ss,rank});components.push({source,components:cc,rank});ev.push(source+': '+[...ss,...cc].join(', '))}}
      const v=classifyText(o.desc,d.fleet);evidence('Texto OS',v.systems.length?v.systems:c.systemCandidates,c.componentCandidates.concat(v.components),4);
      const fls=flSystem(o.fl);if(fls)evidence('Segmento físico SAP (referência técnica)',[fls],[],3);
      if(o.flLabel&&/^1412[- ]/.test(o.fl)&&o.fl.split('-').length>5){const label=o.flLabel.split(';')[0];const q=classifyText(label,d.fleet);if(q.systems.length===1)evidence('Descrição do local SAP',q.systems,q.components,3)}
      if(!v.systems.length&&o.assembly){let q=classifyText(o.assembly,d.fleet);evidence('Conjunto SAP',q.systems,q.components,3)}
      const ns=[...new Set([...(byNote.get(o.note)||[]),...(byNoteOrder.get(o.id)||[])])];
      for(const note of ns){noteIds.add(note.id);if(note.identityConflict||(note.ord&&note.ord!==o.id)||(t&&note.t&&t!==note.t)||(o.eq&&note.eq&&o.eq!==note.eq)||(o.end&&note.dt&&note.dt>o.end)){conf.push('Nota '+note.id+' incompatível');continue}
        const q=classifyText(note.desc,d.fleet), nc=A.classify(note.desc,'','','',note.assembly);evidence('Nota '+note.id,q.systems.length?q.systems:nc.systemCandidates,q.components.concat(nc.componentCandidates),3);
        if(nature==='Não classificada'&&known(nc.nature))nature=nc.nature;
        if(!known(intervention)&&known(nc.intervention))intervention=nc.intervention;
        if(!known(symptom)&&known(nc.symptom)&&!c.negatedSymptoms?.length)symptom=nc.symptom;
      }
      for(const h of pmByOrder.get(o.id)||[]){const ht=tag(g(h,'tag'));if(!t||ht!==t){conf.push('Histórico PM: TAG divergente/indefinida');continue}if(n(g(h,'classificacao'))==='CONFIRMADA'){ev.push('PM Forecast: OS confirmada no cadastro, ciclo '+txt(g(h,'tipo_pm'))+'h');if(nature==='Não classificada'||nature==='Intervenção técnica')nature='Sistemática / preventiva';else if(!/preventiva/i.test(nature))conf.push('PM confirmada diverge da natureza textual')}}
      const matchedSOS=[...new Map([...(bySOrder.get(o.id)||[]),...([...noteIds].flatMap(k=>bySNote.get(k)||[]))].map(r=>[r.k,r])).values()];
      for(const h of matchedSOS){if(!t||t!==h.t||!h.dt||!(o.end||o.start)||h.dt>(o.end||o.start)||(h.ord&&h.ord!==o.id)){conf.push('SOS '+h.k+' sem compatibilidade temporal/ativo/OS');continue}evidence('SOS '+h.k,classifyText(h.sys+' '+h.component,d.fleet).systems,[h.component],3)}
      const rs=byRes.get(o.id)||[], reduced=rs.filter(r=>r.red!==null&&r.red>0),open=rs.filter(r=>relationMB?.role==='reservations'?r.open:mbFlags&&!r.deleted&&!r.final&&r.balance!==null&&r.balance>0),seenCodes=new Set();
      for(const r of reduced){if(!r.desc||seenCodes.has(r.code+'|'+n(r.desc)))continue;seenCodes.add(r.code+'|'+n(r.desc));const q=classifyText(r.desc,d.fleet),sig=R.signature(r.desc),ss=q.mapped?q.systems:sig.systems,cc=q.mapped?q.components:sig.components;
        evidence('MB24 reduzida '+(r.code||r.reservation),ss,cc,2);
        if(!ss.length&&!sig.generic&&!sig.auxiliary&&r.code&&o.start&&t&&!ident.conf){const h=candidate('TAG',t,r.code,3)||candidate('FROTA',d.fleet,r.code,5);if(h)evidence('Associação anterior material/ativo ou frota '+r.code,[h],[],1)}
        if(!known(intervention)&&sig.actions.length===1)intervention=sig.actions[0]+' (provável MB24)';
        if(d.fleet&&r.code){const k=(kitByCode.get(r.code)||[]).filter(x=>n(g(x,'frota'))===n(d.fleet));const ks=distinct(k.flatMap(x=>classifyText(txt(g(x,'sistema'))+' '+txt(g(x,'descricao','produto')),d.fleet).systems));if(ks.length===1)evidence('Kit PM/óleo da frota '+r.code,ks,[],2)}
      }
      if(open.length)ev.push('MB24: '+open.length+' linhas saldo aberto (intenção, não execução)');
      if(reduced.length)ev.push('MB24: '+reduced.length+' linhas redução positiva; não prova consumo');
      if(nature==='Não classificada'&&n(o.type)==='PM01'&&(!o.activity||String(o.activity).padStart(3,'0')==='001')){nature='Corretiva provável (SAP)';ev.push('PM01: natureza administrativa; atividade '+(o.activity||'não disponível'))}
      if(nature==='Não classificada'&&reduced.length&&components.some(x=>x.components.length)){nature='Intervenção técnica provável (MB24)'}
      const choose=(list,key)=>{let x=list.filter(e=>e[key].length);if(!x.length)return {value:'Não identificado',confidence:'Insuficiente'};const top=Math.max(...x.map(e=>e.rank)),p=distinct(x.filter(e=>e.rank===top).flatMap(e=>e[key])),all=distinct(x.flatMap(e=>e[key]));if(p.length>1)return {value:'Múltiplos '+(key==='systems'?'sistemas':'componentes'),confidence:'Ambígua'};if(all.some(s=>s!==p[0]))conf.push('Evidências '+key+' divergentes: '+all.join(' / '));return {value:p[0],confidence:distinct(x.filter(e=>e[key].includes(p[0])).map(e=>e.source.replace(/ .*/,''))).length>1?'Convergente (fontes relacionadas)':x.find(e=>e.rank===top).source}};
      const system=choose(candidates,'systems'),component=choose(components,'components');
      if(ident.conf){system.confidence='Identidade conflitante'}else if(conf.some(x=>x.startsWith('Evidências systems')))system.confidence='Conflitante';
      if(t&&o.start&&o.end&&o.end>=o.start&&!conf.length&&stageForTrain(o.status)&&v.systems.length===1&&system.value===v.systems[0])for(const r of [...new Map(reduced.map(x=>[x.code,x])).values()]){const sig=R.signature(r.desc);if(r.code&&!sig.generic&&!sig.auxiliary)pendingLearn.push({t,fleet:d.fleet,code:r.code,sys:system.value,end:o.end})}
      if(a&&known(system.value)){const compatible=(cByAsset.get(t)||[]).filter(x=>x.systems.includes(system.value));if(compatible.length)ev.push('Topologia atual COMP: '+distinct(compatible.map(x=>x.kind)).slice(0,5).join(', ')+' (contexto, não instalação histórica)')}
      const stage=A.status(o.status),failure=nature==='Indício de falha'&&stage!=='Não executada / cancelada'&&!conf.length&&known(system.value)&&known(symptom)&&!!o.start;
      let repeat=false;if(failure&&t){const rk=JSON.stringify([t,system.value,symptom]),prev=last.get(rk),gap=diff(o.start,prev);repeat=gap!==null&&gap>=0&&gap<=30;last.set(rk,o.start)}
      if(a){a.orders++;if(failure)a.fail++;if(!known(system.value))a.unknown++;if(o.cost!==null){a.cost+=o.cost;a.costN++}}
      let z=agg(t||'Sem ativo',system.value);z.orders++;if(/^Encerrada/.test(stage))z.closed++;if(failure)z.fail++;if(repeat)z.rep++;if(reduced.length)z.mb++;if(o.cost!==null){z.cost+=o.cost;z.costN++}
      const refsForOS=known(system.value)&&known(symptom)&&!conf.length?refs.filter(r=>n(g(r,'Sistema'))===n(system.value)&&n(g(r,'Sintoma'))===n(symptom)&&(!g(r,'Componente (opcional)')||n(g(r,'Componente (opcional)'))===n(component.value))).map(r=>txt(g(r,'ID'))):[];
      results.push([o.id,[...noteIds].join(' | '),t,o.eq,d.family,d.fleet,o.start,o.end,o.type,o.activity,o.status,o.desc,nature,system.value,component.value,intervention,symptom,'Não determinada',system.confidence,ev.join(' | ').slice(0,4000),input.res?.length>1?reduced.length:null,input.res?.length>1&&mbFlags?open.length:null,o.cost,distinct(conf).join(' | '),repeat?'SIM':'NÃO',o.src,o.fl,refsForOS.join(' | ')]);
    }
    const aOut=[...asset.values()].sort((x,y)=>x.t.localeCompare(y.t)).map(a=>{let d=dims(a),h=hm.get(a.t),next=num(g(a.p||{},'proxima_pm_hm')),remain=h&&next!==null?next-h.h:null;return [a.t,[...a.eq].join(' | '),d.family,d.category,d.crit,d.fleet,d.fleetComp,d.description,distinct(a.conf).join(' | '),h?.h??null,h?.d||'',h?.source||'',next,remain,remain===null?'Sem dados':remain<=0?'Atingida na leitura':'A vencer na leitura',a.compN,a.limit,a.limitEst,a.cr,a.cy,a.cu,a.orders,a.fail,a.unknown,a.costN?a.cost:null,a.costN,asOf]});
    const systemOut=[...sysAgg.values()].map(z=>{const d=dims(asset.get(z.t));return [z.t,d.family,d.fleet,z.s,z.orders,z.closed,z.fail,z.rep,z.costN?z.cost:null,z.costN,z.mb,z.red,z.yellow,z.limit,asOf]});
    log('Ordens válidas únicas',results.length,raw?'IW38/IW39 da base':'SOS SAP_OS_DB');log('OS duplicadas',dup.size,'Primeira linha; revisar conflitos');log('Notas válidas',notes.length,rawNotes?'IW29':'SOS SAP_NOTAS_DB');log('Reservas MB24',res.length,res.length?'Snapshot local':'Não carregada; ausência não indica ausência de consumo');log('Reservas sem OS correspondente',res.filter(r=>!osMap.has(r.order)).length);log('OS sem ativo',results.filter(r=>!r[2]).length);for(const [source,count] of identityAudit)log('Identificação TAG · '+source,count,'TAG como chave primária; divergências preservadas');log('OS com identidade conflitante',results.filter(r=>r[23].includes('Identidade conflitante:')).length);log('Notas sem TAG',notes.filter(r=>!r.t).length);log('Notas com identidade conflitante',notes.filter(r=>r.identityConflict).length);log('OS sem sistema único',results.filter(r=>!known(r[13])).length);log('OS sem natureza',results.filter(r=>r[12]==='Não classificada').length);log('OS com conflito',results.filter(r=>r[23]).length);log('Ativos',aOut.length);log('Componentes instalados',cOut.length);log('SOS atuais',sOut.length);
    return {PAINEL_ATIVOS:aOut,SISTEMAS_ATIVOS:systemOut,FATO_OS:results,DIM_COMPONENTES:cOut,SOS_CONTEXTO:sOut,AUDITORIA:audit};
  }
  return {schema,terms,fmea,help,build,rows};
})();
