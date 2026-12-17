/* History Intelligence — semantic chart library. Pure local aggregation.
 * Catalog entries are different populations/measures/dimensions, not dummy chart types.
 * Each measure declares its grain, eligible population and unit. */
(function(g){'use strict';
const txt=v=>String(v??'').trim(),num=v=>typeof v==='number'&&Number.isFinite(v),missing='Não informado',known=v=>!!txt(v)&&!/^não (identificad|informad|classificad|determinad)|^múltiplos|^sem dados/i.test(txt(v));
const clean=v=>txt(v)||missing, day=86400000, iso=v=>/^\d{4}-\d{2}-\d{2}$/.test(txt(v).slice(0,10))&&Number.isFinite(Date.parse(txt(v).slice(0,10)))?txt(v).slice(0,10):'';
const days=(a,b)=>iso(a)&&iso(b)&&iso(b)>=iso(a)?Math.round((Date.parse(iso(b))-Date.parse(iso(a)))/day):null;
const age=(date,c)=>days(date,c.asOf), month=v=>iso(v).slice(0,7)||'', year=v=>iso(v).slice(0,4)||'', week=v=>iso(v)?['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'][new Date(iso(v)+'T00:00:00Z').getUTCDay()]:'';
const band=(v,limits,labels)=>num(v)?labels[limits.findIndex(x=>v<x)===-1?limits.length:limits.findIndex(x=>v<x)]:missing;
const ageBand=v=>band(v,[8,31,61,91,181,366],['0–7 d','8–30 d','31–60 d','61–90 d','91–180 d','181–365 d','366+ d']);
const hourBand=v=>!num(v)?missing:v<0?'Atrasada (<0 h)':v===0?'Atingida (0 h)':v<=100?'0–100 h (>0)':v<=250?'100–250 h (>100)':v<=500?'250–500 h (>250)':'>500 h';
const lifeBand=v=>band(v,[.25,.5,.75,1,1.25],['<25%','25–49%','50–74%','75–99%','100–124%','≥125%']);
const stageClosed=r=>/^Encerrada/.test(r.stage||''), active=r=>['Aberta','Liberada','Liberada com MOME'].includes(r.stage), eligibleFailure=r=>r.nature==='Indício de falha'&&r.stage!=='Não executada / cancelada'&&!r.conflict&&known(r.system)&&known(r.symptom)&&!!iso(r.date)&&!!txt(r.tag);
const reference=(r,c)=>c.orderIndex.get(txt(r.order))||{}, current=(tag,c)=>c.assetIndex.get(txt(tag))||[];
const assetFields={tag:0,family:2,category:3,criticality:4,fleet:5,fleetComp:6};
const dimensions={}, D=(source,key,label,get,options={})=>(dimensions[source]??={})[key]={key,label,get,...options};
const historicalFields={family:'Família / criticidade SOS atual',assetFamily:'Família técnica (descrição SAP)',fleet:'Frota PM atual',fleetComp:'Frota de componentes atual',tag:'TAG',criticality:'Criticidade de componentes atual',system:'Sistema',component:'Componente',nature:'Natureza da intervenção',type:'Tipo de ordem SAP',stage:'Situação da OS',confidence:'Confiança da classificação',activity:'Tipo de atividade SAP',intervention:'Intervenção técnica',symptom:'Sintoma',priority:'Prioridade',workCenter:'Centro de trabalho',userStatus:'Status do usuário',location:'Local de instalação',origin:'Fonte das ordens'};
for(const [k,l] of Object.entries(historicalFields))D('orders',k,l,r=>r[k],{filter:['family','assetFamily','fleet','fleetComp','tag','criticality','system','component','nature','type','stage','confidence'].includes(k)?k:null});
D('orders','month','Mês da entrada/base',r=>month(r.date),{time:true});D('orders','year','Ano da entrada/base',r=>year(r.date),{time:true});D('orders','closedMonth','Mês da conclusão (coorte de entrada/base)',r=>month(r.closed),{time:true});D('orders','weekDay','Dia da semana da entrada/base',r=>week(r.date),{order:['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'],excludeMissing:true});D('orders','ageBand','Faixa de idade das OS ativas',(r,c)=>ageBand(active(r)?age(r.date,c):null),{order:['0–7 d','8–30 d','31–60 d','61–90 d','91–180 d','181–365 d','366+ d'],excludeMissing:true});
D('orders','cycleBand','Faixa de dias entrada → conclusão',r=>ageBand(stageClosed(r)?days(r.date,r.closed):null),{order:['0–7 d','8–30 d','31–60 d','61–90 d','91–180 d','181–365 d','366+ d'],excludeMissing:true});
D('orders','currency','Moeda SAP informada',r=>clean(r.currency),{filter:'currency'});
for(const [k,l] of Object.entries({type:'Tipo de nota',priority:'Prioridade da nota',systemStatus:'Status sistema da nota',userStatus:'Status usuário da nota',tag:'TAG da nota',location:'Local instalação da nota',object:'Objeto técnico da nota'}))D('notes',k,l,r=>r[k]);
D('notes','month','Mês da criação da nota',r=>month(r.created),{time:true});D('notes','year','Ano da criação da nota',r=>year(r.created),{time:true});D('notes','link','Vínculo com OS na carga',(r,c)=>c.noteLinks.has(r.id)?'Vinculada':'Sem OS correspondente');D('notes','ageBand','Faixa de idade desde a criação',(r,c)=>ageBand(age(r.created,c)),{order:['0–7 d','8–30 d','31–60 d','61–90 d','91–180 d','181–365 d','366+ d'],excludeMissing:true});
for(const [k,l] of Object.entries({material:'Código de material SAP',unit:'Unidade de medida',state:'Situação da reserva',needMonth:'Mês da necessidade SAP',movement:'Movimento permitido (flag SAP)'}))D('res',k,l,r=>k==='needMonth'?month(r.need):k==='movement'?(r.flagsPresent?(r.movement==='X'?'Sim':r.movement===''?'Não':'Indefinida'):'Indefinida'):r[k],{time:k==='needMonth'});
for(const k of ['tag','fleet','fleetComp','system','component','nature','type','stage','criticality','family','assetFamily','confidence'])D('res','os_'+k,historicalFields[k]+' da OS vinculada',(r,c)=>reference(r,c)[k],{filter:dimensions.orders[k]?.filter||null});
D('res','link','Vínculo com OS na carga',r=>r.linked?'Vinculada':'Sem OS correspondente');
for(const [k,i] of Object.entries(assetFields)){
 const l=historicalFields[k]||'Categoria SOS atual';
 D('assets',k,l,r=>r[i],{filter:dimensions.orders[k]?.filter||null});
 D('components',k,l,(r,c)=>current(r[1],c)[i],{filter:dimensions.orders[k]?.filter||null});
 D('sos',k,l,(r,c)=>k==='tag'?r[1]:current(r[1],c)[i],{filter:dimensions.orders[k]?.filter||null});
}
D('assets','pmState','Situação PM na última leitura',r=>r[14]);D('assets','pmBand','Faixa de horas até PM',r=>hourBand(r[13]),{order:['Atrasada (<0 h)','Atingida (0 h)','0–100 h (>0)','100–250 h (>100)','250–500 h (>250)','>500 h'],excludeMissing:true});
D('assets','readingAge','Idade da última leitura',(r,c)=>ageBand(age(r[10],c)),{order:['0–7 d','8–30 d','31–60 d','61–90 d','91–180 d','181–365 d','366+ d'],excludeMissing:true});
for(const [k,l,i] of [['kind','Tipo do componente',4],['system','Sistema candidato atual',3],['pn','Part number',5],['assumed','Horímetro presumido',9],['estimated','Vida estimada',10],['status','Status do componente',12]])D('components',k,l,r=>r[i]);
D('components','lifeBand','Fração de vida de referência',r=>lifeBand(r[8]),{order:['<25%','25–49%','50–74%','75–99%','100–124%','≥125%'],excludeMissing:true});D('components','metricMonth','Mês de cálculo da métrica',r=>month(r[11]),{time:true});
for(const [k,l,i] of [['system','Sistema SOS',3],['component','Componente SOS',4],['severity','Gravidade SOS',5],['status','Status operacional SOS',6],['pending','Pendência ativa',10]])D('sos',k,l,r=>r[i]);
D('sos','sampleMonth','Mês da amostra (registros do snapshot)',r=>month(r[2]),{time:true});D('sos','sampleAge','Idade da amostra',(r,c)=>ageBand(age(r[2],c)),{order:['0–7 d','8–30 d','31–60 d','61–90 d','91–180 d','181–365 d','366+ d'],excludeMissing:true});
const groups={
 volume:'Ordens e execução', reliability:'Confiabilidade e indícios', cost:'Custos SAP', timing:'Prazos e idade', backlog:'Notas IW29', materials:'Materiais MB24', pm:'PM Forecast', components:'Controle de componentes', sos:'SOS / preditiva', quality:'Qualidade da informação', cross:'Análises cruzadas'
};
const sources={orders:'Ordens IW38/IW39 · uma OS',notes:'IW29 · uma nota única',res:'MB24 · uma linha do snapshot',assets:'Contexto atual · uma TAG',components:'Contexto atual · componente instalado',sos:'SOS_DB atual · um registro'};
const metric={}, M=(key,source,group,label,agg,get,unit,desc,opt={})=>metric[key]={key,source,group,label,agg,get,unit,desc,...opt};
const count=(key,source,group,label,get,desc,opt={})=>M(key,source,group,label,'sum',get,({orders:'OS',notes:'notas',res:'linhas',assets:'ativos',components:'componentes',sos:'registros SOS'})[source],desc,{additive:true,...opt});
const rate=(key,source,group,label,get,desc,opt={})=>M(key,source,group,label,'rate',get,'%',desc,opt);
const avg=(key,source,group,label,get,unit,desc,opt={})=>M(key,source,group,label,'avg',get,unit,desc,opt);
const flag=b=>b?1:0, value=v=>num(v)?v:null;
count('os','orders','volume','Ordens únicas',()=>1,'Uma linha por ordem SAP deduplicada.');
count('closed','orders','volume','OS encerradas SAP',r=>flag(stageClosed(r)),'Status atual da ordem: ENCE ou ENTE; não comprova conclusão física.');
count('active','orders','volume','OS abertas / liberadas',r=>flag(active(r)),'ABER ou LIB no status atual do exporte.');
count('cancelled','orders','volume','OS não executadas / canceladas',r=>flag(r.stage==='Não executada / cancelada'),'Status SAP atual, sem inferir realização.');
count('corrective','orders','volume','OS de natureza corretiva provável',r=>flag(r.nature==='Corretiva provável (SAP)'),'Classificação administrativa PM01; não equivale a falha comprovada.');
count('preventive','orders','volume','OS de natureza preventiva',r=>flag(r.nature==='Sistemática / preventiva'),'Natureza classificada como sistemática/preventiva.');
rate('closureRate','orders','volume','Proporção de OS encerradas',r=>flag(stageClosed(r)),'OS ENTE ou ENCE ÷ OS no grupo; não é cumprimento de programação.');
count('assetsDistinct','orders','volume','TAGs distintas com ordens',r=>txt(r.tag)||null,'TAGs únicas em cada grupo; grupos podem compartilhar ativos.',{agg:'distinct',additive:false,unit:'ativos'});
count('failure','orders','reliability','OS com indício de falha',r=>flag(r.nature==='Indício de falha'),'Natureza inferida; não é contagem de falhas confirmadas.');
count('repeat','orders','reliability','Repetições em até 30 dias',r=>flag(r.repeat),'Indícios recorrentes no mesmo ativo, sistema e sintoma conforme motor, antes do filtro. Não é MTBF.');
rate('repeatRate','orders','reliability','Proporção de indícios elegíveis recorrentes',r=>eligibleFailure(r)?flag(r.repeat):null,'Repetições ÷ indícios elegíveis (TAG, sistema/sintoma únicos, data, sem conflito, não cancelados).');
rate('failureShare','orders','reliability','Participação de indícios de falha',r=>flag(r.nature==='Indício de falha'),'OS com natureza indício de falha ÷ todas as OS do grupo.');
count('fmea','orders','reliability','OS com referência FMEA',r=>flag(!!txt(r.fmea)),'Referência para investigação, não causa nem modo confirmado.');
count('withNote','orders','backlog','OS com ao menos uma nota vinculada',(r,c)=>c.hasNotes?flag(c.orderLinks.has(r.id)):null,'Existência de vínculo no IW29/IW39, sem multiplicar a OS.',{requires:'notes'});
rate('noteCoverage','orders','backlog','Cobertura de notas vinculadas por OS',(r,c)=>c.hasNotes?flag(c.orderLinks.has(r.id)):null,'OS com vínculo ÷ OS da carga filtrada.',{requires:'notes'});
count('withReduced','orders','materials','OS com redução positiva MB24',(r,c)=>c.hasMB24?num(r.reduced)?flag(r.reduced>0):null:null,'OS com ao menos uma linha de redução positiva; indicador administrativo.',{requires:'res'});
count('withOpen','orders','materials','OS com reserva aberta MB24',(r,c)=>c.hasMB24&&num(r.open)?flag(r.open>0):null,'OS com pelo menos uma linha de saldo aberto válido; flags ausentes ficam fora.',{requires:'res'});
rate('reducedShare','orders','materials','Proporção de OS com redução positiva',(r,c)=>c.hasMB24&&num(r.reduced)?flag(r.reduced>0):null,'OS com redução positiva ÷ OS com indicador disponível na carga.',{requires:'res'});
for(const [key,label,agg,get,desc] of [
 ['actual','Custo real SAP informado','sum',r=>value(r.costReal),'Soma de custos de OS únicas; não equivale a desembolso financeiro.'],
 ['planned','Custo planejado SAP informado','sum',r=>value(r.costPlan),'Soma de custos planejados de OS únicas.'],
 ['actualAvg','Custo real médio por OS com valor','avg',r=>value(r.costReal),'Média dos valores reais informados; ausentes excluídos.'],
 ['plannedAvg','Custo planejado médio por OS com valor','avg',r=>value(r.costPlan),'Média dos valores planejados informados.'],
 ['variance','Diferença real − planejado (pares válidos)','sum',r=>num(r.costReal)&&num(r.costPlan)?r.costReal-r.costPlan:null,'Somente OS com os dois valores informados; diferença pode ser negativa.'],
 ['actualP90','Percentil 90 do custo real','p90',r=>value(r.costReal),'90º percentil dos custos reais válidos; por moeda.']
])M(key,'orders','cost',label,agg,get,'moeda',desc,{partition:r=>clean(r.currency),additive:agg==='sum'&&key!=='variance',signed:key==='variance'||key==='actual'||key==='planned',monetary:true});
rate('costCoverage','orders','cost','Cobertura de custo real',r=>flag(num(r.costReal)),'OS com valor real informado (inclusive zero) ÷ todas as OS.');
rate('planCoverage','orders','cost','Cobertura de custo planejado',r=>flag(num(r.costPlan)),'OS com valor planejado informado (inclusive zero) ÷ todas as OS.');
const closeDays=r=>stageClosed(r)?days(r.date,r.closed):null, activeAge=(r,c)=>active(r)?age(r.date,c):null;
avg('cycleDays','orders','timing','Dias médios entrada → conclusão',closeDays,'dias','Dias calendário entre entrada/base e conclusão SAP, somente encerradas com datas válidas. Não é MTTR.');
M('cycleP50','orders','timing','Mediana de dias entrada → conclusão','p50',closeDays,'dias','Mediana do intervalo calendário, não mão de obra ou tempo parado.');
M('cycleP90','orders','timing','P90 de dias entrada → conclusão','p90',closeDays,'dias','90º percentil do intervalo calendário; não é MTTR.');
avg('activeAge','orders','timing','Idade média das OS ativas',activeAge,'dias','Idade calendário na data da carga para OS ABER/LIB com data válida.');
count('activeOver30','orders','timing','OS ativas há mais de 30 dias',(r,c)=>{const a=activeAge(r,c);return a===null?null:flag(a>30)},'OS abertas/liberadas com idade válida superior a 30 dias.');
count('ageHist','orders','timing','OS ativas com idade calculável',(r,c)=>activeAge(r,c)!==null?1:null,'Distribuição da idade desde entrada/base na data da carga.');
count('cycleHist','orders','timing','OS encerradas com intervalo calculável',r=>closeDays(r)!==null?1:null,'Distribuição de dias calendário entrada/base → conclusão.');
for(const [key,label,get,desc] of [
 ['systemCoverage','Sistema único identificado',r=>flag(known(r.system)),'Exclui sistema não identificado e múltiplos sistemas.'],
 ['componentCoverage','Componente único identificado',r=>flag(known(r.component)),'Exclui componente não identificado e múltiplos componentes.'],
 ['natureCoverage','Natureza classificada',r=>flag(known(r.nature)),'Cobertura da classificação de natureza, não acurácia.'],
 ['tagCoverage','TAG identificada',r=>flag(!!txt(r.tag)),'Ordens com TAG reconciliada pelo motor.'],
 ['symptomCoverage','Sintoma identificado',r=>flag(known(r.symptom)),'Indicação de sintoma normalizado.'],
 ['interventionCoverage','Intervenção identificada',r=>flag(known(r.intervention)),'Indicação técnica disponível.'],
 ['conflictShare','Proporção de OS com conflito',r=>flag(!!txt(r.conflict)),'Conflitos explicitados pelo classificador.'],
 ['blankTextShare','OS sem texto breve (%)',r=>flag(!txt(r.text)),'Histórico com texto SAP vazio; outros sinais podem ter informado classificação.']
])rate(key,'orders','quality',label,get,desc);
count('unknownSystem','orders','quality','OS sem sistema único',r=>flag(!known(r.system)),'Inclui sistema não identificado ou múltiplos sistemas.');
count('unknownNature','orders','quality','OS sem natureza classificada',r=>flag(!known(r.nature)),'Ordens sem natureza classificada.');
count('conflicts','orders','quality','OS com conflito de evidência',r=>flag(!!txt(r.conflict)),'Conflitos do motor de classificação.');
count('notes','notes','backlog','Notas únicas',()=>1,'Contagem de notas únicas na seleção relacional; não pressupõe que estejam abertas.');
count('noteLinked','notes','backlog','Notas com vínculo SAP',(r,c)=>flag(c.noteLinks.has(r.id)),'Nota com pelo menos uma OS correspondente no carregamento completo.');
count('noteOrphan','notes','backlog','Notas sem OS correspondente',(r,c)=>flag(!c.noteLinks.has(r.id)),'Inclui notas sem referência ou cuja OS não foi carregada; use escopo Toda a fonte ou Sem vínculo.');
rate('noteLinkedRate','notes','backlog','Proporção de notas com vínculo',(r,c)=>flag(c.noteLinks.has(r.id)),'Notas com OS correspondente ÷ notas no escopo. Use Toda a fonte para avaliar cobertura total.');
avg('noteAge','notes','backlog','Idade média das notas',(r,c)=>age(r.created,c),'dias','Dias desde a criação até a carga, independente de status; não é tempo de espera aberto.');
count('noteAged','notes','backlog','Notas com mais de 90 dias',(r,c)=>{const a=age(r.created,c);return a===null?null:flag(a>90)},'Idade desde criação superior a 90 dias, independente de status.');
count('lines','res','materials','Linhas MB24',()=>1,'Uma linha por posição registrada no snapshot; linhas indistinguíveis são preservadas.');
count('reductionLines','res','materials','Linhas com redução positiva',r=>num(r.reduced)?flag(r.reduced>0):null,'Redução positiva de quantidade no SAP; não comprova consumo físico.');
count('openLines','res','materials','Linhas de saldo aberto válido',r=>r.state==='Revisar dados'?null:flag(r.open),'Saldo aberto + flags SAP; registros inconclusivos excluídos.');
count('reviewLines','res','materials','Linhas MB24 para revisão',r=>flag(r.state==='Revisar dados'||r.quantityConflict),'Flags ou quantidades inconsistentes.');
count('orphanLines','res','materials','Linhas sem OS correspondente',r=>flag(!r.linked),'Não há OS correspondente na carga. Use Toda a fonte ou Sem vínculo.');
count('materialDistinct','res','materials','Materiais SAP distintos',r=>txt(r.material)||null,'Códigos de material distintos por grupo, não aditivos entre grupos.',{agg:'distinct',additive:false,unit:'materiais'});
count('resOrders','res','materials','OS distintas associadas à MB24',r=>r.linked?txt(r.order)||null:null,'Ordens presentes na carga com linhas de reserva; grupos podem compartilhar OS.',{agg:'distinct',additive:false,unit:'OS'});
rate('reductionLineRate','res','materials','Proporção de linhas com redução',r=>num(r.reduced)?flag(r.reduced>0):null,'Linhas com redução positiva ÷ linhas com quantidade reduzida informada.');
rate('openLineRate','res','materials','Proporção de linhas de saldo aberto',r=>r.state==='Revisar dados'?null:flag(r.open),'Linhas abertas ÷ linhas com situação interpretável.');
for(const [key,label,get,desc] of [
 ['requiredQty','Quantidade necessária SAP',r=>value(r.required),'Soma requerida no snapshot, incluindo reservas não abertas.'],
 ['reducedQty','Quantidade reduzida positiva SAP',r=>num(r.reduced)?Math.max(0,r.reduced):null,'Valores positivos de redução no snapshot, não consumo físico.'],
 ['openQty','Quantidade de saldo aberto válido',r=>r.open?value(r.balance):null,'Soma de diferença só para reservas abertas válidas.']
])M(key,'res','materials',label,'sum',get,'UM',desc,{partition:r=>txt(r.unit)||null,additive:true,materialQty:true,signed:key==='requiredQty'});
count('assetCount','assets','pm','TAGs no cadastro / histórico',()=>1,'TAGs identificadas no histórico e/ou cadastros disponíveis. Não equivale à frota ativa.');
count('pmMeasured','assets','pm','Ativos com horas até PM conhecidas',r=>flag(num(r[13])),'Ativos com próxima PM e última leitura compatíveis.');
count('pmDue','assets','pm','PM atingidas na última leitura',r=>num(r[13])?flag(r[13]<=0):null,'Horas restantes ≤ 0 na última leitura disponível; não extrapola para hoje.');
count('pmNext100','assets','pm','PM a vencer em até 100 h',r=>num(r[13])?flag(r[13]>0&&r[13]<=100):null,'Janela de 0 a 100 horas restantes na última leitura.');
avg('pmHours','assets','pm','Horas médias até PM',r=>value(r[13]),'horas','Próxima PM menos horímetro da última leitura; valores negativos representam PM atingida.',{signed:true});
rate('pmDueRate','assets','pm','Proporção de PM atingidas',r=>num(r[13])?flag(r[13]<=0):null,'Ativos com PM atingida ÷ ativos com intervalo conhecido.');
avg('hmAge','assets','pm','Idade média das leituras HM',(r,c)=>age(r[10],c),'dias','Dias entre última leitura e data da carga, sem inventar horas trabalhadas.');
count('components','components','components','Componentes instalados registrados',()=>1,'Registros de componentes com status instalado no controle atual.');
count('lifeKnown','components','components','Componentes com fração de vida conhecida',r=>flag(num(r[8])),'Referência em horas e horas de ciclo disponíveis.');
count('lifeExceeded','components','components','Componentes em ≥100% da referência',r=>num(r[8])?flag(r[8]>=1):null,'Horas de ciclo / referência ≥ 1; não é falha prevista.');
rate('lifeExceededRate','components','components','Proporção de componentes em ≥100%',r=>num(r[8])?flag(r[8]>=1):null,'Componentes ≥ referência ÷ componentes com fração calculável.');
avg('meanLife','components','components','Fração média de vida de referência',r=>num(r[8])?r[8]*100:null,'%','Média das frações individuais (horas ciclo/referência), não vida restante probabilística.');
avg('meanCycleHours','components','components','Horas médias de ciclo calculadas',r=>value(r[7]),'horas','Horas de ciclo registradas/calculadas dos componentes instalados.');
count('estimatedLife','components','components','Componentes com vida estimada',r=>flag(r[10]==='SIM'),'Flag de vida estimada do cadastro.');
count('assumedHm','components','components','Componentes com horímetro presumido',r=>flag(r[9]==='SIM'),'Flag de horímetro presumido do cadastro.');
count('sosCount','sos','sos','Registros SOS no snapshot atual',()=>1,'Registros em SOS_DB; não inclui o arquivo histórico inteiro.');
count('sosPending','sos','sos','Pendências SOS ativas',r=>flag(r[10]==='SIM'),'Status operacional ativo no snapshot atual.');
count('sosRed','sos','sos','Pendências SOS vermelhas',r=>flag(r[10]==='SIM'&&r[5]==='Vermelho'),'Gravidade vermelha e status pendente no snapshot.');
count('sosYellow','sos','sos','Pendências SOS amarelas',r=>flag(r[10]==='SIM'&&r[5]==='Amarelo'),'Gravidade amarela e status pendente no snapshot.');
count('sosUndefined','sos','sos','Pendências SOS de gravidade indefinida',r=>flag(r[10]==='SIM'&&r[5]==='Indefinida'),'Pendências sem gravidade normalizada.');
avg('sosAge','sos','sos','Idade média das amostras pendentes',(r,c)=>r[10]==='SIM'?age(r[2],c):null,'dias','Desde a data da amostra até a data de carga; não é prazo SLA.');
const catalog=[],add=(m,d,series=null,extra={})=>{
 const met=metric[m],dim=dimensions[met.source][d],sub=series&&dimensions[met.source][series];if(!dim||series&&!sub)throw Error('Dimensão inválida '+m+'/'+d+'/'+series);
 // Avoid tautological views (coverage of a dimension grouped by itself, or a flag by its own value).
 const tautologies={closed:['stage'],active:['stage'],cancelled:['stage'],closureRate:['stage'],corrective:['nature'],preventive:['nature'],failure:['nature'],failureShare:['nature'],systemCoverage:['system'],unknownSystem:['system'],componentCoverage:['component'],natureCoverage:['nature'],unknownNature:['nature'],tagCoverage:['tag'],symptomCoverage:['symptom'],interventionCoverage:['intervention'],noteLinked:['link'],noteOrphan:['link'],noteLinkedRate:['link'],openLines:['state'],openLineRate:['state'],reviewLines:['state'],orphanLines:['link'],pmMeasured:['pmState'],pmDue:['pmState','pmBand'],pmDueRate:['pmState','pmBand'],lifeKnown:['lifeBand'],lifeExceeded:['lifeBand'],lifeExceededRate:['lifeBand'],assumedHm:['assumed'],estimatedLife:['estimated'],sosPending:['pending','status'],sosRed:['severity','pending'],sosYellow:['severity','pending'],sosUndefined:['severity','pending']};
 if((tautologies[m]||[]).includes(d)||(tautologies[m]||[]).includes(series))return;
 const id=[m,d,series||'',extra.special||''].filter(Boolean).join(':');
 if(catalog.some(x=>x.id===id))return;
 catalog.push({id,metric:m,source:met.source,group:series?'cross':met.group,dimension:d,series:series||null,title:extra.title||met.label+' · '+dim.label+(sub?' × '+sub.label:''),description:extra.description||met.desc,type:extra.type||(series?(dim.time?'stacked':'heatmap'):dim.time?'line':'bar'),...extra});
};
const many=(ms,ds)=>ms.forEach(m=>ds.forEach(d=>add(m,d)));
const main=['fleet','fleetComp','family','assetFamily','tag','criticality','system','component','nature','type','stage','month','year'];
many(['os','closed','active','cancelled','corrective','preventive','closureRate','assetsDistinct'],[...main,'priority','activity','workCenter','weekDay']);
many(['os'],['intervention','symptom','confidence','userStatus','location','origin','closedMonth']);
many(['failure','repeat','repeatRate','failureShare','fmea'],[...main,'symptom','intervention','confidence']);
many(['withNote','noteCoverage','withReduced','withOpen','reducedShare'],main);
many(['actual','planned','actualAvg','plannedAvg','variance','actualP90','costCoverage','planCoverage'],[...main,'priority','workCenter','currency']);
many(['cycleDays','cycleP50','cycleP90','activeAge','activeOver30'],[...main,'priority','workCenter']);
add('ageHist','ageBand',null,{type:'histogram'});add('cycleHist','cycleBand',null,{type:'histogram'});
many(['systemCoverage','componentCoverage','natureCoverage','tagCoverage','symptomCoverage','interventionCoverage','conflictShare','blankTextShare','unknownSystem','unknownNature','conflicts'],[...main,'confidence','workCenter']);
many(['notes','noteLinked','noteOrphan','noteLinkedRate','noteAge','noteAged'],['type','priority','systemStatus','userStatus','tag','location','object','month','year','link']);
add('notes','ageBand',null,{type:'histogram'});
const rmain=['material','unit','state','needMonth','movement','link','os_tag','os_fleet','os_system','os_component','os_nature','os_type','os_stage','os_criticality','os_family'];
many(['lines','reductionLines','openLines','reviewLines','orphanLines','materialDistinct','resOrders','reductionLineRate','openLineRate'],rmain);
many(['requiredQty','reducedQty','openQty'],rmain.filter(x=>x!=='unit'));
const amain=['fleet','fleetComp','family','category','criticality','tag','pmState'];
many(['assetCount','pmMeasured','pmDue','pmNext100','pmHours','pmDueRate','hmAge'],amain);add('pmMeasured','pmBand',null,{type:'histogram'});add('pmMeasured','readingAge',null,{type:'histogram'});
const cmain=['fleet','fleetComp','family','criticality','tag','kind','system','pn','assumed','estimated','lifeBand'];
many(['components','lifeKnown','lifeExceeded','lifeExceededRate','meanLife','meanCycleHours','estimatedLife','assumedHm'],cmain);
const smain=['fleet','fleetComp','family','criticality','tag','system','component','severity','status','sampleMonth','pending'];
many(['sosCount','sosPending','sosRed','sosYellow','sosUndefined','sosAge'],smain);add('sosPending','sampleAge',null,{type:'histogram'});
// Curated cross-dimensional combinations with distinct questions; no blind Cartesian product of all axes.
for(const [ms,ds] of [
 [['os','failure','repeat','closed','actual','unknownSystem','systemCoverage','withReduced'],[['fleet','system'],['family','system'],['system','nature'],['component','symptom'],['criticality','system'],['fleet','nature'],['tag','system']]],
 [['os','closed','active','corrective','preventive'],[['month','fleet'],['month','nature'],['month','stage'],['month','system']]],
 [['actual','planned','variance'],[['month','fleet'],['month','system'],['month','nature']]],
 [['os','active','closed'],[['priority','stage'],['workCenter','stage'],['type','nature']]],
 [['notes','noteAge'],[['month','type'],['priority','systemStatus'],['tag','link']]],
 [['lines','reductionLines','openLines','reviewLines'],[['material','os_fleet'],['material','os_system'],['os_fleet','state'],['os_system','state'],['needMonth','state'],['os_criticality','state']]],
 [['reducedQty','openQty'],[['material','os_fleet'],['material','os_system'],['needMonth','state']]],
 [['assetCount','pmDue','pmNext100'],[['fleet','pmState'],['fleet','criticality'],['criticality','pmBand']]],
 [['components','lifeExceeded','lifeExceededRate'],[['fleet','system'],['kind','lifeBand'],['fleet','lifeBand'],['kind','assumed']]],
 [['sosCount','sosPending','sosRed'],[['fleet','severity'],['system','severity'],['severity','status'],['sampleMonth','severity']]]
])for(const m of ms)for(const [d,s] of ds)add(m,d,s,{type:dimensions[metric[m].source][d].time&&metric[m].additive?'stacked':'heatmap'});
// Distribution presets: quantiles of actual individual values, not averages of aggregates.
for(const m of ['actual','cycleDays','activeAge','meanLife'])for(const d of metric[m].source==='components'?['fleet','system','kind']:['fleet','system','nature'])add(m,d,null,{special:'box',type:'boxplot',title:'Distribuição individual · '+metric[m].label+' por '+dimensions[metric[m].source][d].label});
// Paired observation plots: each point is the same unique OS or component, and only valid pairs are displayed.
const scatterDefs=[
 {id:'scatter:real-plan',metric:'actual',source:'orders',group:'cost',dimension:'tag',title:'Custo real × custo planejado por OS',description:'Cada ponto é uma OS com ambos os custos informados, separado por moeda. Não infere correlação causal.',special:'scatter',type:'scatter',xLabel:'Custo planejado',xGet:r=>value(r.costPlan),point:r=>r.id},
 {id:'scatter:cost-cycle',metric:'actual',source:'orders',group:'cost',dimension:'tag',title:'Custo real × dias entrada → conclusão por OS',description:'Pares válidos de custo real e dias calendário até conclusão SAP; não é MTTR.',special:'scatter',type:'scatter',xLabel:'Dias calendário entrada → conclusão',xGet:closeDays,point:r=>r.id},
 {id:'scatter:component-hours',metric:'meanCycleHours',source:'components',group:'components',dimension:'kind',title:'Horas de ciclo × vida de referência dos componentes',description:'Um ponto por componente instalado com horas de ciclo e referência positiva; não representa risco probabilístico de falha.',special:'scatter',type:'scatter',xLabel:'Vida de referência (h)',xGet:r=>num(r[6])&&r[6]>0?r[6]:null,point:r=>r[0]},
 {id:'scatter:pm-reading',metric:'pmHours',source:'assets',group:'pm',dimension:'tag',title:'Horas até PM × idade da última leitura',description:'Um ponto por TAG com leitura e previsão válidas. Mostra defasagem da medição, não predição de falha.',special:'scatter',type:'scatter',xLabel:'Idade da última leitura (dias)',xGet:(r,c)=>age(r[10],c),point:r=>r[0]}
];catalog.push(...scatterDefs);
const defaultStyle={'os:system':'pareto','os:nature':'donut','os:fleet':'treemap','failure:system':'pareto','reductionLines:material':'pareto','notes:type':'donut','sosCount:severity':'donut','components:kind':'treemap','unknownSystem:confidence':'pareto'};
for(const def of catalog)if(defaultStyle[def.id])def.type=defaultStyle[def.id];
const byId=new Map(catalog.map(x=>[x.id,x]));
const INDEX=new WeakMap();
function prepare(data,{orders=data.orders||[],notes=data.notes||[],res=data.reserves||[],filtered=false,scope='all'}={}){
 let ind=INDEX.get(data);if(!ind){ind={orderIndex:new Map((data.orders||[]).map(r=>[txt(r.id),r])),assetIndex:new Map((data.assets||[]).map(r=>[txt(r[0]),r])),noteLinks:new Set((data.links||[]).map(r=>txt(r.note))),orderLinks:new Set((data.links||[]).map(r=>txt(r.order)))};INDEX.set(data,ind)}
 const tags=new Set(orders.map(r=>txt(r.tag)).filter(Boolean));
 return {...ind,hasNotes:!!data.hasNotes,hasMB24:!!data.hasMB24,asOf:data.asOf||new Date().toISOString(),scope,filtered,rows:{orders,notes,res,assets:(data.assets||[]).filter(r=>!filtered||tags.has(txt(r[0]))),components:(data.components||[]).filter(r=>!filtered||tags.has(txt(r[1]))),sos:(data.sos||[]).filter(r=>!filtered||tags.has(txt(r[1])))}};
}
function quantile(sorted,p){let i=(sorted.length-1)*p,j=Math.floor(i);return sorted[j]+(sorted[Math.min(j+1,sorted.length-1)]-sorted[j])*(i-j)}
function aggregate(ctx,def){
 const m=metric[def.metric],d=dimensions[m.source][def.dimension],sd=def.series?dimensions[m.source][def.series]:null,src=ctx.rows[m.source]||[];
 const unavailable=(m.source==='notes'||m.requires==='notes')&&!ctx.hasNotes?'IW29 não carregada.':(m.source==='res'||m.requires==='res')&&!ctx.hasMB24?'MB24 não carregada.':'';
 if(unavailable)return {rows:[],total:0,eligible:0,excludedDimension:0,excludedUnit:0,units:[],unavailable};
 if(def.special==='scatter'){let excludedUnit=0;const rows=[];for(const r of src){const unit=m.partition?m.partition(r,ctx):m.unit;if(!unit){excludedUnit++;continue}const x=def.xGet(r,ctx),y=m.get(r,ctx);if(num(x)&&num(y))rows.push({label:clean(def.point(r)),series:'',unit,value:y,x,n:1,total:1,box:null})}return {rows,total:src.length,eligible:rows.length,excludedDimension:0,excludedUnit,units:[...new Set(rows.map(r=>r.unit))].sort(),unavailable:''}}

 const buckets=new Map();let eligible=0,excludedDimension=0,excludedUnit=0;
 for(const r of src){
  const x=clean(d.get(r,ctx)),y=sd?clean(sd.get(r,ctx)):'';
  if((d.time||d.excludeMissing)&&x===missing||(sd?.time||sd?.excludeMissing)&&y===missing){excludedDimension++;continue}
  const unit=m.partition?m.partition(r,ctx):m.unit;if(!unit){excludedUnit++;continue}
  const k=JSON.stringify([x,y,unit]);let z=buckets.get(k);if(!z){z={label:x,series:y,unit,total:0,n:0,sum:0,set:m.agg==='distinct'?new Set():null,values:def.special==='box'||m.agg==='p50'||m.agg==='p90'?[]:null};buckets.set(k,z)}z.total++;
  const v=m.get(r,ctx);if(m.agg==='distinct'){if(!txt(v))continue;z.set.add(txt(v));z.n++;eligible++;continue}if(!num(v))continue;
  eligible++;z.n++;z.sum+=v;if(z.values)z.values.push(v)
 }
 const rows=[];for(const z of buckets.values()){
  if(!z.n)continue;let val=z.sum,box=null;if(z.values)z.values.sort((a,b)=>a-b);
  if(def.special==='box'){if(z.n<4)continue;box=[z.values[0],quantile(z.values,.25),quantile(z.values,.5),quantile(z.values,.75),z.values[z.n-1]];val=box[2]}
  else if(m.agg==='avg')val=z.sum/z.n;else if(m.agg==='rate')val=100*z.sum/z.n;else if(m.agg==='distinct')val=z.set.size;else if(m.agg==='p50'||m.agg==='p90')val=quantile(z.values,m.agg==='p50'?.5:.9);
  rows.push({label:z.label,series:z.series,unit:z.unit,value:val,n:z.n,total:z.total,box});
 }
 rows.sort((a,b)=>a.unit.localeCompare(b.unit,'pt-BR')||(d.time?a.label.localeCompare(b.label):d.order?d.order.indexOf(a.label)-d.order.indexOf(b.label):b.value-a.value||a.label.localeCompare(b.label,'pt-BR'))||a.series.localeCompare(b.series,'pt-BR'));
 return {rows,total:src.length,eligible,excludedDimension,excludedUnit,units:[...new Set(rows.map(r=>r.unit))].sort(),unavailable:''};
}
function modes(def,rows){const m=metric[def.metric],d=dimensions[m.source][def.dimension];if(def.special==='scatter')return ['scatter'];if(def.special==='box')return ['boxplot'];if(def.series)return ['heatmap',...(m.additive&&rows.every(r=>r.value>=0)?['stacked']:[])];const ans=d.time?['line','column']:d.order?['histogram','bar']:['bar','column'];if(m.additive&&!d.time&&!d.order&&rows.every(r=>r.value>=0)&&rows.some(r=>r.value>0))ans.push('pareto','donut','treemap');return ans}
function recommended(def,rows){const opts=modes(def,rows);return opts.includes(def.type)?def.type:opts[0]}
const featured=['os:month','os:fleet:system','failure:system','repeat:tag','actual:system','noteOrphan:priority','openLines:os_fleet','reductionLines:material','pmDue:fleet','lifeExceeded:kind','sosRed:system','systemCoverage:fleet'];
g.HICharts={groups,sources,dimensions,metric,catalog,byId,prepare,aggregate,modes,recommended,featured,missing};
})(globalThis);
