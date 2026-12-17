const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const context=vm.createContext({console});vm.runInContext(fs.readFileSync(path.join(__dirname,'../Engine.gs'),'utf8'),context);
const HI=context.HI, asOf='2026-12-16T09:00:00';
const input={
pm:[['tag','equipamento_sap','descricao','frota','proxima_pm_hm'],['111-001','10001','Ativo sintético','FROTA A',1000],['111-002','10002','Outro ativo','FROTA B',2000]],
ce:[['Ativo_ID','Codigo_Ativo','Equipamento_SAP','Descricao_Ativo','Criticidade','Frota'],['AT1','111-001','10001','Ativo sintético','Produção','FROTA A']],
crit:[['tag','criticidade','categoria'],['111-001','2-PRODUÇÃO','Categoria A']],
readings:[['tag','data_leitura','horimetro','origem','anulada'],['111-001','2026-12-10',1100,'MANUAL','NÃO'],['111-001','2026-12-15',2000,'MANUAL','SIM']],
cpt:[['Componente_ID','Ativo_ID_Atual','Local_ID_Atual','Tipo_Componente','Status','Vida_Util_Referencia_h','Horas_Ciclo_Calculadas_h','Horimetro_Presumido','Vida_Util_Estimada'],['C1','AT1','L1','Comando final','INSTALADO',100,110,'SIM','NÃO']],
loc:[['Local_ID','Caminho'],['L1','Comando final']],
sos:[['sos_id','id_ativo','data_amostra','sistema_normalizado','componente_normalizado','gravidade','status_operacional','nota_sap','ordem_sap'],['S1','111-001','2026-11-01','Hidráulico','Bomba hidráulica','Ação necessária','PENDENTE_ENGENHARIA','','70001'],['S2','111-001','2026-12-15','Freios','Freio','Monitorar componente','PENDENTE_PLANEJAMENTO','','70002'],['S3','111-001','2026-11-02','Motor diesel','Motor diesel','Nenhuma ação necessária','MONITORADO_SEM_ACAO','','']],
orders:[['Ordem','Nota','Campo de ordenação','Equipamento','Texto breve','Tipo de ordem','Tipo atividad.manut.','Data de entrada','Data de conclusão','Status do sistema','Custos tot.reais'],[70001,'','111-001','10001','','PM01','001','2026-11-02','2026-11-03','ENCE',123],[70002,'','111-001','10001','','PM01','001','2026-11-01','2026-11-03','ENCE',10],[70003,'','111-001','10001','VAZAMENTO MANGUEIRA HIDRAULICA','PM01','001','2026-12-01','2026-12-02','ENTE',10],[70004,'','111-001','10001','VAZAMENTO MANGUEIRA HIDRAULICA','PM01','001','2026-12-09','2026-12-10','ENCE',10],[70005,'','111-001','10002','','PM01','001','2026-12-10','','LIB',20],[70006,'','111-001','10001','','PM01','001','2026-12-10','','LIB',20],[70007,'','111-001','10001','','PM01','001','2026-12-10','','LIB',20]],
res:[['Nº reserva','Ordem','Material','Texto breve material','Quantidade reduzida','Quantidade diferença','Item foi eliminado','Com registro final','Permitido movimento'],[1,70006,40000001,'FILTRO TRANSMISSAO',1,0,'X','X','X'],[2,70007,40000002,'BOMBA HIDRAULICA',0,1,'','','X']],
};
const o=HI.build(input,asOf);const f=Object.fromEntries(o.FATO_OS.map(r=>[r[0],r]));const a=o.PAINEL_ATIVOS.find(r=>r[0]==='111-001');
assert.equal(f[70001][13],'Hidráulico');assert.equal(f[70002][13],'Não identificado');assert.match(f[70002][23],/temporal/);
assert.equal(f[70004][24],'SIM');assert.equal(f[70003][17],'Não determinada');assert.match(f[70003][27],/FC-HOSE/);
assert.equal(f[70005][2],'');assert.match(f[70005][23],/Identidade conflitante/);assert.equal(f[70006][13],'Transmissão / trem de força');assert.equal(f[70006][20],1);assert.equal(f[70007][13],'Não identificado');assert.equal(f[70007][21],1);
assert.equal(a[13],-100);assert.equal(a[16],1);assert.equal(a[17],1);assert.equal(a[18],1);assert.equal(a[19],1);assert.equal(a[20],0);
assert.equal(o.FATO_OS.length,7);assert.equal(o.FATO_OS.reduce((s,r)=>s+(r[22]||0),0),213);
for(const [name,rs] of Object.entries(o))for(const row of rs)assert.equal(row.length,HI.schema[name].length,name);
console.log('PASS: vínculos exatos e temporais, classificação, MB24, conflito de identidade, PM, vida, SOS, recorrência, FMEA e reconciliação de custos.');

const history={pm:input.pm,orders:[input.orders[0]],res:[input.res[0]]};
const add=(ord,start,end,desc)=>{history.orders.push([ord,'','111-001','10001',desc,'PM01','001',start,end,'ENCE',1]);history.res.push([ord,ord,40000088,'ACOPLAMENTO 983',1,0,'','X'])};
add(80001,'2026-10-01','2026-10-02','REPARAR TRANSMISSAO');
add(80002,'2026-10-02','2026-10-03','REPARAR TRANSMISSAO');
add(80003,'2026-10-03','2026-10-06','REPARAR TRANSMISSAO');
add(80004,'2026-10-04','2026-10-04','');
add(80005,'2026-10-07','2026-10-07','');
const hist=Object.fromEntries(HI.build(history,asOf).FATO_OS.map(r=>[r[0],r]));
assert.equal(hist[80004][13],'Não identificado','não treinar com OS que termina no futuro');
assert.equal(hist[80005][13],'Transmissão / trem de força','associação histórica somente após 3 OS anteriores');
console.log('PASS: calibração material/ativo sem uso de OS encerradas após ordem-alvo.');
