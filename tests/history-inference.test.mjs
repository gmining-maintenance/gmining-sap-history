import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/history-semantic.js';
import '../src/history-analytics.js';
import '../src/history-relations.js';
const E=globalThis.SAPAnalytics,R=globalThis.SAPRelations;
const orderHeader=['Ordem','Nota','Texto breve','Tipo de ordem','Status do sistema','Campo de ordenação','Equipamento','Denominação do objeto técnico'];
const reserveHeader=['Nº reserva','Ordem','Material','Texto breve material','Unid.medida básica','Qtd.necessária','Quantidade diferença','Quantidade reduzida','Qtd. UM registro','Permitido movimento','Item foi eliminado','Com registro final'];
const noteHeader=['Nota','Ordem','Tipo de nota','Descrição'];
const os=(id,d,stage='ENTE',note='',tag='001-001',asset='1')=>[id,note,d,'PM01',stage,tag,asset,'Caminhão 777'];
const mr=(id,code,description,req=2,red=2,deleted='X')=>['100',id,code,description,'EA',req,req-red,red,req,'',deleted,''];
function build(orders,res=[],notes=[],extra=[]){const rows=E.merge([E.read([orderHeader,...orders])]).rows,rel=R.create(rows,[R.read([reserveHeader,...res]),R.read([noteHeader,...notes]),...extra]);R.enrichMaterials(rows,rel);return {rows,rel};}
test('explicit corrective is distinct from confirmed failure; new explicit scope and typos',()=>{
 assert.equal(E.classify('MANUTENÇÃO CORRETIVA','PM01','001','','').nature,'Corretiva declarada');
 assert.equal(E.classify('CORRETIVA VAZAMENTO FREIO','PM01','001','','').nature,'Indício de falha');
 assert.equal(E.classify('SEM DEFEITO NO FREIO','','','','').symptom,'Não informado');
 assert.equal(E.classify('MOTOR DE PARTIDA','','','','').system,'Elétrico / eletrônico');
 assert.equal(E.classify('SUSBTITUIÇÃO PNEUS','PM01','001','','').intervention,'Substituição');
 assert.equal(E.classify('PNEU FURADO','','','','').nature,'Indício de falha');
});
test('closed deleted positive reduction is usable evidence; no reduction is weak and cancellation retains intent',()=>{
 const {rows}=build([os('1','Serviço'),os('2','Serviço'),os('3','Serviço','LIB'),os('4','Serviço','NEXE LIB')],[mr('1','101','FILTRO COMBUSTIVEL'),mr('2','102','FILTRO COMBUSTIVEL',2,0),mr('3','103','FILTRO COMBUSTIVEL',2,0),mr('4','104','FILTRO COMBUSTIVEL')]);
 const [a,b,c,d]=rows;
 assert.equal(a.system,'Combustível');assert.equal(a.nature,'Intervenção técnica');assert.equal(a.component,'Filtro');assert.equal(a.materialEvidence[0].mode,'Histórica · eliminada com redução');assert.equal(a.intervention,'Serviço de filtragem (provável MB24)');
 assert.equal(b.system,'Não identificado');assert.equal(b.materialConfidence,'Histórica · baixa');assert.equal(b.materialSecondarySystems[0],'Combustível');
 assert.equal(c.system,'Não identificado');assert.equal(c.materialEvidence.length,0);
 assert.equal(d.system,'Não identificado');assert.equal(d.nature,'Não classificada');assert.equal(d.materialContext,'OS cancelada · intenção');assert.equal(d.materialEvidence[0].mode,'Intenção de OS cancelada');
});
test('no false replacement, generic hardware, or system overwrite; multiple specific material systems remain explicit',()=>{
 const {rows}=build([os('1','Manutenção corretiva'),os('2','Serviço'),os('3','Troca freio'),os('4','Serviço'),os('5','Serviço')],[mr('1','11','KIT VEDACAO CILINDRO HIDRAULICO'),mr('2','12','PARAFUSO 123'),mr('3','13','ALTERNADOR'),mr('4','14','ALTERNADOR'),mr('4','15','FILTRO COMB'),mr('5','16','SERVICO DE CONSERTO PNEUS')]);
 assert.equal(rows[0].nature,'Corretiva declarada');assert.equal(rows[0].component,'Vedação');assert.equal(rows[0].system,'Hidráulico');assert.equal(rows[0].intervention,'Não informada');
 assert.equal(rows[1].nature,'Não classificada');assert.equal(rows[1].system,'Não identificado');
 assert.equal(rows[2].system,'Freios');assert.equal(rows[2].materialConflict,true);
 assert.equal(rows[3].system,'Múltiplos sistemas');assert.deepEqual(new Set(rows[3].systemCandidates),new Set(['Elétrico / eletrônico','Combustível']));
 assert.match(rows[4].intervention,/Reparo \/ correção/);assert.equal(rows[4].system,'Pneus / rodas');
});
test('note-only evidence is usable, copied description is not independent and conflicting domains do not force an answer',()=>{
 const {rows}=build([os('1','Serviço','ENTE','11'),os('2','Freio','ENTE','12'),os('3','Serviço','ENTE','13'),os('4','Sem vazamento no freio','ENTE','14')],[mr('3','31','ALTERNADOR')],[['11','1','M1','Reparo vazamento freio'],['12','2','M1','Freio'],['13','3','M1','Troca filtro combustível'],['14','4','M1','Vazamento freio']]);
 assert.equal(rows[0].system,'Freios');assert.equal(rows[0].nature,'Indício de falha');assert.equal(rows[0].symptom,'Vazamento');assert.equal(rows[0].confidence,'Nota IW29');
 assert.equal(rows[1].noteEvidence.length,0);
 assert.equal(rows[2].system,'Não identificado');assert.equal(rows[2].materialConflict,true);
 assert.equal(rows[3].symptom,'Não informado');assert.notEqual(rows[3].nature,'Indício de falha');
});
test('optional local kit master enriches abbreviated names and matches fleet signatures without overriding explicit corrective',()=>{
 const f=R.read([['TAG','FROTA'],['001-001','Synthetic fleet']]);
 const k=R.read([['FROTA','PM','COD SAP','DESCRIÇÃO','QUANTIDADE'],['Synthetic fleet','500','101','Filtro de combustível',1],['Synthetic fleet','500','102','Filtro de ar',1],['Synthetic fleet','500','103','Filtro de óleo do motor',1]]);
 assert.equal(k.role,'kits');assert.equal(f.role,'fleets');
 const {rows,rel}=build([os('1','Serviço'),os('2','Manutenção corretiva')],[...['1','2'].flatMap(id=>['101','102','103'].map(code=>mr(id,code,'FILTR '+code)))],[],[f,k]);
 assert.equal(rel.kitRows.length,3);assert.equal(rows[0].kitMatch.coverage,1);assert.equal(rows[0].kitMatch.precision,1);assert.equal(rows[0].nature,'Sistemática / preventiva');assert.equal(rows[0].system,'Múltiplos sistemas');assert.equal(rows[1].nature,'Corretiva declarada');assert.equal(rows[1].materialConflict,true);assert.ok(rows[0].materialEvidence[0].catalogEvidence.length);
});
test('historical association needs support and independent assets; duplicates do not inflate it',()=>{
 const rows=[],parts=[];for(let i=1;i<=22;i++){rows.push(os(String(i),'Reparo de freio','ENTE','','001-00'+(i%3+1),String(i%3+1)));parts.push(mr(String(i),'900','FILTRO 900'),mr(String(i),'900','FILTRO 900'));}
 rows.push(os('99','Serviço'));parts.push(mr('99','900','FILTRO 900'));
 const {rows:result}=build(rows,parts);
 const r=result.find(x=>x.id==='99');assert.equal(r.system,'Freios');assert.equal(r.confidence,'Material · associação histórica');assert.equal(r.materialEvidence[0].history.support,22);
});
test('material system nomenclature resolves specific bilingual and abbreviated names without generic system inference',()=>{
 assert.deepEqual(R.signature('FILTR COMB 123').systems,['Combustível']);
 assert.deepEqual(R.signature('FILTRO AR COND').systems,['Cabine / climatização']);
 assert.deepEqual(R.signature('BORDA COR 123').systems,['Implementos / FPS']);
 assert.deepEqual(R.signature('SAPATA FREIO').systems,['Freios']);
 assert.deepEqual(R.signature('PARAFUSO 123').systems,[]);
 assert.deepEqual(R.signature('FILTRO 123').systems,[]);
});

test('material narrows the probable activity without claiming replacement or physical consumption',()=>{
 const {rows}=build([os('1','Serviço'),os('2','Serviço'),os('3','Serviço'),os('4','Serviço'),os('5','Serviço'),os('6','Serviço','LIB'),os('7','Serviço','NEXE LIB')],
 [mr('1','101','FILTRO OLEO DO MOTOR'),mr('2','102','OLEO HIDRAULICO'),mr('3','103','FILTRO HIDRAULICO'),mr('3','104','OLEO HIDRAULICO'),mr('4','105','OLEO LUBRIFICANTE'),mr('5','106','SERVICO DE MANUT PREVENT CORRETIVA'),mr('6','107','FILTRO HIDRAULICO',2,0,''),mr('7','108','FILTRO HIDRAULICO')]);
 assert.equal(rows[0].intervention,'Serviço de filtragem (provável MB24)');
 assert.equal(rows[1].intervention,'Serviço de fluidos / lubrificação (provável MB24)');
 assert.equal(rows[1].system,'Hidráulico');assert.equal(rows[2].intervention,'Serviço de fluidos e filtros (provável MB24)');
 assert.equal(rows[3].intervention,'Não informada');assert.equal(rows[3].system,'Não identificado');
 assert.equal(rows[4].nature,'Intervenção técnica');assert.equal(rows[4].intervention,'Não informada');
 assert.equal(rows[5].intervention,'Serviço de filtragem (provável MB24)');assert.equal(rows[5].materialContext,'OS ativa · escopo previsto');
 assert.equal(rows[6].intervention,'Não informada');
 assert.deepEqual(R.signature('LIQUIDO ARREFECIMENTO').systems,['Arrefecimento']);assert.deepEqual(R.signature('LIQUIDO ARREFECIMENTO').components,[]);assert.deepEqual(R.signature('FILTRO ARLA').systems,['Pós-tratamento / emissões']);assert.deepEqual(R.signature('TRAVA RODAS').systems,[]);
 assert.deepEqual(R.signature('GIROFLEX AMBAR').systems,['Elétrico / eletrônico']);
 assert.deepEqual(R.signature('OLEO LUBRIFICANTE 15W40').systems,[]);
});

test('PM01 + 001 is a low-confidence administrative fallback, not a failure or action',()=>{
 const E=globalThis.SAPAnalytics,R=globalThis.SAPRelations;
 const orders=E.merge([E.read([[...orderHeader,'Tipo atividad.manut.'],[...os('1',''), '001'],[...os('2','Troca pneu'), '001'],[...os('3','', 'NEXE LIB'), '001'],[...os('4',''), '004'],[...os('5','Serviço','ENTE','21'), '001'],[...os('6','Serviço'), '001']])]).rows;
 const rel=R.create(orders,[R.read([noteHeader,['21','5','M1','Inspeção de rotina']]),R.read([reserveHeader,mr('6','101','FILTRO COMBUSTIVEL')])]);
 R.enrichMaterials(orders,rel);
 const [a,b,c,d,e,f]=orders;
 assert.equal(a.nature,'Corretiva provável (SAP)');assert.equal(a.materialBefore.nature,'Não classificada');
 assert.equal(a.system,'Não identificado');assert.equal(a.symptom,'Não informado');assert.equal(a.intervention,'Não informada');
 assert.ok(a.classificationChanges.includes('nature ← PM01 + 001'));
 assert.equal(b.nature,'Intervenção técnica');assert.equal(c.nature,'Não classificada');assert.equal(d.nature,'Não classificada');
 assert.equal(e.nature,'Inspeção / diagnóstico');assert.equal(f.nature,'Intervenção técnica');
});
