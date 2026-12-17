const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ctx=vm.createContext({console});for(const f of ['Engine.gs','ui/session-core.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx);
const S=ctx.HISession, input={
 orders:[['Ordem','Nota','Campo de ordenação','Equipamento','Texto breve','Tipo de ordem','Tipo atividad.manut.','Data-base do início','Data de conclusão','Status do sistema','Custos tot.reais','Moeda','Custos totais plan.'],['00070001','90001','040-001','10001','','PM01','001','2026-11-02','2026-11-03','ENCE',123,'BRL',100],['70002','','040-002','10002','REPARAR FREIO','PM01','001','2026-11-03','','LIB',55,'USD',60],['70001','','040-002','10002','DUPLICADA','PM01','001','2026-11-03','','LIB',500,'USD',600]],
 notes:[['Nota','Ordem','Descrição','Data da nota'],['90001','70001','FILTRO TRANSMISSAO','2026-11-02'],['90002','70001','Reparo','2026-11-02'],['90003','99999','Nota sem OS','2026-11-02']],
 res:[['Nº reserva','Item da reserva','Ordem','Material','Texto breve material','Unid.medida básica','Qtd.necessária','Quantidade diferença','Quantidade reduzida','Item foi eliminado','Com registro final','Permitido movimento'],['1','10','70001','400001','FILTRO TRANSMISSAO','UN',3,1,2,'','','X'],['1','20','70001','400002','O RING','UN',1,0,1,'','X','X'],['2','10','99999','400001','FILTRO TRANSMISSAO','UN',4,4,0,'','','X']]
};
const a=S.build(input,{},'2026-12-17T12:00:00');assert.equal(a.orders.length,2);assert.equal(a.notes.length,3);assert.equal(a.reserves.length,3);assert.equal(a.links.length,2);
const o=a.orders.find(x=>x.id==='70001');assert.ok(o);assert.equal(o.costReal,123);assert.equal(o.costPlan,100);assert.equal(o.reduced,2);assert.equal(o.open,1);assert.match(o.system,/Transmissão/);assert.equal(o.currency,'BRL');
const ids=S.select(a,{q:'70001'});assert.equal(ids.length,1);assert.equal(S.related(a,ids).res.length,2);assert.equal(S.related(a,ids).notes.length,2);assert.equal(S.related(a,ids,'unlinked').res.length,1);assert.equal(S.related(a,ids,'unlinked').notes.length,1);assert.equal(S.group(a.orders,'type','costReal').length,2);
const b=S.build({orders:input.orders,res:input.res.map(r=>r.slice(0,9))});assert.equal(b.orders.find(x=>x.id==='70001').open,null);assert.equal(b.reserves[0].open,false);assert.ok(b.warnings.length);
const c=S.build({orders:input.orders});assert.equal(c.hasMB24,false);assert.equal(c.hasNotes,false);assert.equal(c.orders[0].reduced,null);
assert.equal(S.csv('a;b\r\n"x;y";"x""z"')[1][0],'x;y');assert.equal(S.csv('a;b\r\n"x;y";"x""z"')[1][1],'x"z');
assert.equal(S.project(a).orders.rid.length,2);assert.equal(S.project(a).links.order_id.length,2);
console.log('PASS: deduplicação OS, vínculos de notas, MB24, filtros, moeda, ausência de fontes e CSV.');
const ident=S.build({
 orders:[['Ordem','Texto breve','Tipo de ordem','Campo de ordenação','Equipamento','Descrição do Objeto Técnico','Local de instalação'],
 ['1','','PM01','sem TAG','30000','TAG 040-001',''],
 ['2','','PM01','','040 – 002','',''],
 ['3','','PM01','','90000','','SITE-040-003'],
 ['4','','PM01','040-004','40000','040-005','']],
 notes:[['Nota','Ordem','Descrição','Campo de ordenação','Equipamento','Descrição do Objeto Técnico','Local de instalação'],['101','1','Reparo','sem TAG','','040-001','']]
});
const byId=new Map(ident.orders.map(o=>[o.id,o]));
assert.equal(byId.get('1').tag,'040-001');assert.equal(byId.get('1').sort,'sem TAG');assert.equal(byId.get('2').tag,'040-002');assert.equal(byId.get('3').tag,'040-003');
assert.equal(byId.get('4').tag,'040-004');assert.ok(byId.get('4').identityConflict);assert.equal(ident.notes[0].tag,'040-001');
assert.equal(S.select(ident,{tag:'040-003'}).length,1);assert.equal(S.select(ident,{q:'SITE-040-003'}).length,1);
console.log('PASS: aliases do objeto técnico, filtros, notas, campos brutos e divergências.');
// Corporate source projection permits the four SAP identity fields if present,
// without reading unrelated/sensitive columns or requiring newly optional headers.
vm.runInContext(fs.readFileSync(path.join(__dirname,'../Code.gs'),'utf8'),ctx);
const mockHeaders=['ordem_sap','objeto_tecnico','Campo de ordenação','Descrição do Objeto Técnico','Equipamento','Local de instalação','campo_privado'];
const mockData=[mockHeaders,['1','texto','040-001','CAT 040-001','10001','SITE-040-001','não ler']];
ctx.mockSpreadsheet={getSheetByName:()=>({getLastColumn:()=>mockHeaders.length,getLastRow:()=>mockData.length,getRange:(start,col,n,w)=>({getValues:()=>mockData.slice(start-1,start-1+n).map(r=>r.slice(col-1,col-1+w))})})};
const projected=vm.runInContext("readProjected_(mockSpreadsheet,'SAP_OS_DB',['ordem_sap','objeto_tecnico'],identityHeaders_())",ctx);
for(const col of ['Campo de ordenação','Descrição do objeto técnico','Equipamento','Local de instalação'])assert.ok(projected[0].some(x=>ctx.SAPAnalytics.norm(x)===ctx.SAPAnalytics.norm(col)),col);
assert.ok(!projected[0].includes('campo_privado'));
console.log('PASS: projeção Apps Script permite os campos opcionais de identidade, sem colunas alheias.');
