/* History Intelligence Ecosystem | Google Apps Script. Não altera fontes externas. */
const HI_PROPS=['HI_BASE_ID','HI_PM_ID','HI_COMPONENTS_ID','HI_SOS_ID'];
const HI_OUTPUT=['PAINEL_ATIVOS','SISTEMAS_ATIVOS','FATO_OS','DIM_COMPONENTES','SOS_CONTEXTO','AUDITORIA'];
const HI_SOURCE=[
 ['pm','PM','EQUIPAMENTOS','tag,equipamento_sap,descricao,frota,proxima_pm_hm'],
 ['readings','PM','LEITURAS','tag,data_leitura,horimetro,origem,anulada'],
 ['ph','PM','HISTORICO_PM','ordem,tag,data_pm,tipo_pm,classificacao'],
 ['kits','PM','KITS_PM','frota,tipo_pm,codigo_sap,descricao,part_number'],
 ['oils','PM','KITS_OLEO','frota,tipo_pm,sistema,produto,codigo_sap'],
 ['ce','COMPONENTS','Equipamentos','Ativo_ID,Codigo_Ativo,Equipamento_SAP,Descricao_Ativo,Criticidade,Frota,Local_Instalacao_SAP'],
 ['loc','COMPONENTS','Locais_Instalacao','Local_ID,Caminho,Nome_Local'],
 ['cpt','COMPONENTS','Componentes','Componente_ID,Tipo_Componente,Part_Number,Status,Vida_Util_Referencia_h,Vida_Util_Estimada,Horas_Ciclo_Calculadas_h,Horimetro_Presumido,Ativo_ID_Atual,Local_ID_Atual,Metricas_Calculadas_Em'],
 ['apps','COMPONENTS','Aplicacoes','Aplicacao_ID,Componente_ID,Ativo_ID,Local_ID,Data_Remocao'],
 ['crit','SOS','CONFIG_CRITICIDADE_EQUIPAMENTOS','tag,criticidade,categoria,frota'],
 ['sos','SOS','SOS_DB','sos_id,relatorio_laboratorio,id_ativo,equipamento_normalizado,componente_original,componente_normalizado,sistema_normalizado,gravidade,nota_sap,ordem_sap,status_operacional,data_amostra'],
 ['arc','SOS','SOS_ARCHIVE','sos_id,relatorio_laboratorio,id_ativo,equipamento_normalizado,componente_original,componente_normalizado,sistema_normalizado,gravidade,nota_sap,ordem_sap,status_operacional,data_amostra'],
 ['sosOrders','SOS','SAP_OS_DB','ordem_sap,nota_sap,tipo_ordem,data_base_inicio,data_conclusao,texto_breve,objeto_tecnico,status_sistema,equipamento_sap,custos_reais,local_instalacao'],
 ['sosNotes','SOS','SAP_NOTAS_DB','nota_sap,ordem_sap,data_nota,objeto_tecnico,descricao_nota']
];
function config_(){
 const p=PropertiesService.getScriptProperties(), cfg={};
 HI_PROPS.forEach(k=>{const v=p.getProperty(k);if(!v||!/^[\w-]{20,}$/.test(v))throw Error('Preencha '+k+' nas propriedades do script. Use somente o ID da planilha corporativa.');cfg[k]=v});
 if(new Set(Object.values(cfg)).size!==4)throw Error('Os quatro IDs precisam ser distintos; a base de saída não pode ser uma origem.');
 return cfg;
}
function book_(cfg){return SpreadsheetApp.openById(cfg.HI_BASE_ID)}
function onOpen(){SpreadsheetApp.getUi().createMenu('History Intelligence').addItem('Preparar base','prepararBase').addItem('Atualizar análise','atualizarAnalise').addToUi()}
function doGet(){return HtmlService.createHtmlOutputFromFile('Index').setTitle('History Intelligence · Ecossistema')}
function sheet_(book,name){const s=book.getSheetByName(name);if(!s)throw Error('Aba ausente: '+name);return s}
function header_(s){if(!s.getLastColumn())return [];return s.getRange(1,1,1,s.getLastColumn()).getValues()[0]}
function readInput_(book,name,required){
 const s=sheet_(book,name),last=s.getLastRow(),width=s.getLastColumn(),h=header_(s);
 if(!width||last<2)return [h];
 if(!required.every(x=>h.some(v=>globalThis.SAPAnalytics.norm(v)===globalThis.SAPAnalytics.norm(x))))throw Error('Cabeçalhos incompatíveis em '+name+' (exigidos: '+required.join(', ')+')');
 let m=[h];for(let i=2;i<=last;i+=4000)m=m.concat(s.getRange(i,1,Math.min(4000,last-i+1),width).getValues());return m
}
function readProjected_(book,name,fields){
 const s=sheet_(book,name),h=header_(s).map(globalThis.SAPAnalytics.norm),cols=fields.map(f=>h.indexOf(globalThis.SAPAnalytics.norm(f))+1);
 const missing=fields.filter((_,i)=>cols[i]<=0);if(missing.length)throw Error('Contrato '+name+' alterado. Colunas ausentes: '+missing.join(', '));
 const count=s.getLastRow()-1;if(count<=0)return [fields];
 // Ler somente colunas de negócio autorizadas; não buscar raw JSON, comentários ou usuários.
 const pairs=cols.map((c,i)=>({c,i})).sort((a,b)=>a.c-b.c),groups=[];
 for(const p of pairs){const prev=groups[groups.length-1];if(prev&&p.c===prev[prev.length-1].c+1)prev.push(p);else groups.push([p])}
 const all=[fields];
 for(let offset=0;offset<count;offset+=5000){const len=Math.min(5000,count-offset),output=Array.from({length:len},()=>Array(fields.length).fill(''));for(const gr of groups){const values=s.getRange(offset+2,gr[0].c,len,gr.length).getValues();for(let r=0;r<len;r++)for(let c=0;c<gr.length;c++)output[r][gr[c].i]=values[r][c]}all.push(...output)}
 return all
}
function safe_(v){if(v===null||v===undefined)return '';if(typeof v==='string'&&/^[=+@-]/.test(v))return "'"+v;return v}
function write_(s,head,body){
 const width=head.length, needed=body.length+1;if(s.getMaxColumns()<width)s.insertColumnsAfter(s.getMaxColumns(),width-s.getMaxColumns());if(s.getMaxRows()<needed)s.insertRowsAfter(s.getMaxRows(),needed-s.getMaxRows());
 const old=s.getLastRow();s.getRange(1,1,1,width).setValues([head]);s.getRange(1,1,1,width).setFontWeight('bold').setBackground('#222522').setFontColor('#ffffff').setWrap(true);s.setFrozenRows(1);
 for(let i=0;i<body.length;i+=2000){const block=body.slice(i,i+2000).map(r=>r.map(safe_));s.getRange(i+2,1,block.length,width).setValues(block)}
 if(old>needed)s.getRange(needed+1,1,old-needed,width).clearContent();
}
function prepararBase(){
 const cfg=config_(),b=book_(cfg),lock=LockService.getScriptLock();lock.waitLock(10000);
 try{for(const [name,h] of Object.entries(HI.schema)){
  let s=b.getSheetByName(name);if(!s)s=b.insertSheet(name);
  if(s.getLastRow()===0){write_(s,h,name==='MAPA_TERMOS'?HI.terms:name==='FMEA_REFERENCIAS'?HI.fmea:name==='LEIA_ME'?HI.help:[])}
 }return 'Base preparada. Não foram alteradas as origens.'}finally{lock.releaseLock()}
}
function atualizarAnalise(){
 const cfg=config_(),b=book_(cfg),lock=LockService.getScriptLock();if(!lock.tryLock(1000))throw Error('Atualização em andamento.');
 const stamp=Utilities.formatDate(new Date(),'America/Sao_Paulo',"yyyy-MM-dd'T'HH:mm:ss");
 let auditSheet;
 try{
  auditSheet=sheet_(b,'AUDITORIA');
  // Nunca carregar dados nem apagar abas de entrada; recusar saída com cabeçalho estranho.
  for(const name of HI_OUTPUT){const s=sheet_(b,name),h=header_(s);if(h.length&&HI.schema[name].some((v,i)=>h[i]!==v))throw Error('Esquema de saída alterado: '+name+'. Restaure o cabeçalho antes de atualizar.')}
  write_(auditSheet,HI.schema.AUDITORIA,[[stamp,'ESTADO','PROCESSANDO','Saídas indisponíveis até conclusão']]);SpreadsheetApp.flush();
  const sources={PM:SpreadsheetApp.openById(cfg.HI_PM_ID),COMPONENTS:SpreadsheetApp.openById(cfg.HI_COMPONENTS_ID),SOS:SpreadsheetApp.openById(cfg.HI_SOS_ID)};
  const input={orders:readInput_(b,'SAP_ORDENS',['Ordem','Texto breve','Tipo de ordem']),notes:readInput_(b,'SAP_NOTAS',['Nota','Ordem','Descrição']),res:readInput_(b,'SAP_RESERVAS',['Nº reserva','Ordem','Material','Quantidade reduzida','Quantidade diferença']),terms:readInput_(b,'MAPA_TERMOS',['Termo','Sistema','Ativo']),fmea:readInput_(b,'FMEA_REFERENCIAS',['ID','Sistema','Sintoma','Ativo'])},sourceAudit=[];
  for(const [key,role,tab,fields] of HI_SOURCE){
   if(key==='sosOrders'&&input.orders.length>1||key==='sosNotes'&&input.notes.length>1)continue;
   input[key]=readProjected_(sources[role],tab,fields.split(','));sourceAudit.push([stamp,'Fonte '+role+'/'+tab,input[key].length-1,'Leitura de colunas permitidas']);
  }
  const result=HI.build(input,stamp);
  for(const name of HI_OUTPUT.filter(n=>n!=='AUDITORIA'))write_(sheet_(b,name),HI.schema[name],result[name]);
  // Formatos explícitos. Identificadores pesquisáveis preservados como texto.
  let comp=sheet_(b,'DIM_COMPONENTES');if(result.DIM_COMPONENTES.length)comp.getRange(2,9,result.DIM_COMPONENTES.length,1).setNumberFormat('0.0%');
  let a=sheet_(b,'PAINEL_ATIVOS');if(result.PAINEL_ATIVOS.length){a.getRange(2,10,result.PAINEL_ATIVOS.length,1).setNumberFormat('0.0');a.getRange(2,25,result.PAINEL_ATIVOS.length,1).setNumberFormat('#,##0.00')}
  write_(auditSheet,HI.schema.AUDITORIA,[[stamp,'ESTADO','CONCLUÍDO','Dados integrados; consultar lacunas abaixo'],...sourceAudit,...result.AUDITORIA]);SpreadsheetApp.flush();
  return {ok:true,assets:result.PAINEL_ATIVOS.length,orders:result.FATO_OS.length,stamp};
 }catch(e){if(auditSheet){try{write_(auditSheet,HI.schema.AUDITORIA,[[stamp,'ESTADO','FALHOU','Verifique configuração, contratos e acesso. '+String(e.message).replace(/[\w-]{30,}/g,'[identificador omitido]')]]);SpreadsheetApp.flush()}catch(_){}}throw Error('Falha de atualização. Consulte AUDITORIA na base corporativa.')}
 finally{lock.releaseLock()}
}
function obterPainel(){
 const cfg=config_(),b=book_(cfg),audit=sheet_(b,'AUDITORIA'),status=audit.getLastRow()>=2?audit.getRange(2,1,1,4).getDisplayValues()[0]:[];
 if(status[2]!=='CONCLUÍDO')return {ready:false,state:status[2]||'SEM ATUALIZAÇÃO'};
 function read(n){const s=sheet_(b,n),nr=s.getLastRow(),w=HI.schema[n].length;if(nr<2)return [];return s.getRange(2,1,nr-1,w).getValues().map(r=>r.map(v=>v instanceof Date?Utilities.formatDate(v,'America/Sao_Paulo','yyyy-MM-dd'):v))}
 const assets=read('PAINEL_ATIVOS'),systems=read('SISTEMAS_ATIVOS');
 const after=audit.getRange(2,1,1,4).getDisplayValues()[0];if(after.join('|')!==status.join('|'))return {ready:false,state:'ATUALIZAÇÃO EM ANDAMENTO'};
 return {ready:true,stamp:status[0],assets,systems}
}
