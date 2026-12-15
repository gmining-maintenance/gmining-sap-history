import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/history-analytics.js';
import '../src/history-relations.js';
const E=globalThis.SAPAnalytics,R=globalThis.SAPRelations;
const orders=E.merge([E.read([
 ['Ordem','Nota','Texto breve','Tipo de ordem','Status do sistema','Custos tot.reais','Moeda'],
 ['00010','100','Reparo','PM01','LIB MOME',200,'BRL'],
 ['20','103','Reparo','PM01','ENTE',300,'BRL'],
 ['30','104','Reparo','PM01','ABER',100,'BRL'],
 ['40','105','Reparo','PM01','NEXE LIB',50,'BRL'],
])]).rows;
const note=R.read([
 ['Nota','Ordem','Tipo de nota','Descrição','Criado em','Modificado em','Status usuário'],
 ['100','10','M1','Synthetic','2026-01-01','2026-01-01','MSPR'],
 ['101','00010','M1','Synthetic','2026-01-02','2026-01-02','MSPR'],
 ['103','','M1','Reverse reference','2026-01-03','2026-01-03','MSEN'],
 ['102','999','M1','Orphan','2026-01-04','2026-01-04','MSPN'],
 ['104','20','M1','Conflicting link','2026-01-05','2026-01-05','MSPR'],
 ['100','10','M1','Older version','2026-01-01','2025-12-31','MSPN'],
]);
const headers=['Nº reserva','Ordem','Material','Texto breve material','Unid.medida básica','Qtd.necessária','Quantidade diferença','Quantidade reduzida','Qtd.  UM registro','Permitido movimento','Item foi eliminado','Com registro final','Data da necessidade'];
const x=(id,os,mat,um,req,bal,red,mov='',del='',fin='')=>[id,os,mat,'Synthetic material',um,req,bal,red,req,mov,del,fin,'2026-01-10'];
const reserves=R.read([headers,
 x('1','10','001','EA',5,3,2,'X'),
 x('1','10','001','EA',5,3,2,'X'), // cannot dedup without position
 x('1','10','001','L',4,4,0),
 x('2','20','001','EA',5,5,0,'X','X'),
 x('2','20','001','EA',5,5,0,'X','','X'),
 x('3','30','', 'EA',5,0,5),
 x('4','40','002','EA',5,3,2,'X'),
 x('5','999','003','EA',3,3,0,'X'),
 x('6','30','003','EA',4,2,0,'X'), // quantity conflict
]);
test('classifies by header, preserves actual grain and reconciles both link directions',()=>{
 const rel=R.create(orders,[note,reserves]),a=R.slice(rel,orders);
 assert.equal(rel.notes.length,5);assert.equal(rel.reservations.length,9);assert.equal(rel.links.length,5);
 assert.equal(rel.quality.duplicateNotes,1);assert.equal(rel.quality.duplicateReservationRows,1);assert.equal(rel.quality.unlinkedNotes,1);assert.equal(rel.quality.orphanReservations,1);assert.equal(rel.quality.multiOrderNotes,1);
 assert.equal(rel.links.find(x=>x.note==='100').origin,'IW29 + IW39');assert.equal(rel.links.find(x=>x.note==='103').origin,'IW39');
 assert.equal(a.cross.length,4);assert.equal(a.cross[0].noteCount,2);assert.equal(a.cross[0].reserveCount,3);assert.equal(a.cross[0].openCount,3);
 assert.equal(a.cross.filter(x=>x.active&&x.openCount>0).length,1);
 assert.equal(a.cross.find(x=>x.id==='20').materialState,'Final / eliminada');assert.equal(a.cross.find(x=>x.id==='30').materialState,'Revisar dados');
 assert.equal(a.cross.find(x=>x.id==='40').active,false);
 assert.deepEqual(a.reservations.map(x=>x.state),[R.states.allowed,R.states.allowed,R.states.blocked,R.states.deleted,R.states.final,R.states.zero,R.states.allowed,R.states.review]);
 assert.equal(reserves.rows[0].recordQuantity,5);assert.equal(reserves.rows[0].reduced,2);assert.equal(rel.quality.quantityConflicts,1);
 const totals=R.materialTotals(a.reservations);assert.equal(totals.find(x=>x.material==='001'&&x.unit==='EA').balance,6);assert.equal(totals.find(x=>x.material==='001'&&x.unit==='L').balance,4);
});
test('recortes use a semijoin, not a multiplication; unmatched notes and reserve rows remain available',()=>{
 const rel=R.create(orders,[note,reserves]),idx=R.index(rel),a=R.slice(rel,[orders[0]],idx);
 assert.equal(a.notes.length,2);assert.equal(a.reservations.length,3);assert.equal(a.cross.length,1);assert.equal(a.links.length,2);
 assert.equal(R.slice(rel,[],idx,'all').notes.length,5);assert.equal(R.slice(rel,[],idx,'unlinked').notes[0].id,'102');
 assert.equal(R.slice(rel,[],idx,'unlinked').reservations.length,1);
 assert.equal(R.age(note.rows[0],'2026-01-31'),30);assert.equal(R.age(note.rows[0],'2025-01-01'),null);
});
test('missing snapshot is unknown; multiple MB24 sheets are rejected to avoid double counting',()=>{
 const only=R.create(orders,[]),a=R.slice(only,orders);
 assert.equal(a.cross[0].reserveCount,null);assert.equal(a.cross[0].noteCount,null);assert.equal(a.cross[0].materialState,'MB24 não carregada');
 assert.throws(()=>R.create(orders,[reserves,reserves]),/apenas uma aba MB24/);
});
test('missing flags do not establish an open balance',()=>{
 const b=R.read([headers.slice(0,9),x('9','10','001','EA',5,3,2).slice(0,9)]);assert.equal(b.rows[0].state,R.states.review);
});
test('numeric SAP key identity in IW39 preserves one original displayed order',()=>{
 const b=E.read([['Ordem','Texto breve','Tipo de ordem'],['00010','a','PM01'],['10','b','PM01']]);assert.equal(E.merge([b]).rows.length,1);
});
