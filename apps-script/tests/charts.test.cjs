const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ctx=vm.createContext({console});for(const file of ['ui/chart-core.js','ui/chart-ui.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),ctx);
const C=ctx.HICharts,U=ctx.HIChartUI;
const shared={family:'Produção',assetFamily:'Caminhão',fleet:'Frota A',fleetComp:'Frota A',tag:'040-001',criticality:'Alta',system:'Hidráulico',component:'Bomba',nature:'Indício de falha',type:'PM01',stage:'Encerrada (ENCE)',confidence:'Texto OS',activity:'001',intervention:'Reparo',symptom:'Vazamento',priority:'2',workCenter:'A',userStatus:'ENC',location:'LOCAL',origin:'Arquivo',date:'2026-11-01',closed:'2026-11-11',text:'VAZAMENTO',costReal:120,costPlan:100,currency:'BRL',repeat:false,conflict:'',reduced:2,open:1,fmea:'H1'};
const orders=[
 {...shared,id:'1'}, {...shared,id:'2',date:'2026-11-15',closed:'2026-11-20',repeat:true,costReal:80,costPlan:200},
 {...shared,id:'3',tag:'040-002',fleet:'Frota B',system:'Freio',currency:'USD',costReal:40,costPlan:20,reduced:0,open:0},
 {...shared,id:'4',tag:'040-002',fleet:'Frota B',system:'Não identificado',component:'Não identificado',nature:'Não classificada',date:'2026-12-01',closed:'',stage:'Aberta',costReal:null,costPlan:null,reduced:null,open:null,conflict:'conflito',text:'',fmea:''},
 {...shared,id:'5',date:'',closed:'',costReal:0,costPlan:0,repeat:false,nature:'Sistemática / preventiva'},
];
const notes=[{id:'91',order:'1',tag:'040-001',created:'2026-10-01',type:'M1',priority:'2',systemStatus:'ABER',userStatus:'PEND',object:'motor'},{id:'92',order:'1',tag:'040-001',created:'2026-11-01',type:'M1',priority:'2',systemStatus:'ENC'},{id:'93',order:'999',tag:'040-002',created:'2026-10-01',type:'M2',priority:'1',systemStatus:'ABER'}];
const baseRes={order:'1',linked:true,material:'M01',unit:'UN',state:'Saldo aberto · movimento permitido',need:'2026-11-02',required:4,reduced:1,balance:3,open:true,flagsPresent:true,movement:'X'};
const reserves=[{...baseRes},{...baseRes,required:2,reduced:2,balance:0,open:false,state:'Registro final'}, {...baseRes,unit:'KG',required:8,reduced:6,balance:2}, {...baseRes,unit:'',reduced:99}, {...baseRes,order:'999',linked:false,material:'M02',unit:'UN',required:7,reduced:0,balance:7}, {...baseRes,order:'3',material:'M03',unit:'UN',required:4,reduced:2,balance:2,open:false,state:'Revisar dados',quantityConflict:true}];
const assets=[['040-001','1','Produção','A','Alta','Frota A','Frota A','cat','',1000,'2026-11-01','HM',950,-50,'Atingida na leitura',1,1],['040-002','2','Apoio','B','Média','Frota B','Frota B','cat','',1000,'2026-12-01','HM',1050,50,'A vencer na leitura',1,0],['040-003','','','','','','','','',null,'','',null,null,'Sem dados']];
const comp=(id,tag,ref,cycle,ratio,pres='NÃO',est='NÃO')=>[id,tag,'LOC','Hidráulico','Bomba','PN',ref,cycle,ratio,pres,est,'2026-11-01','INSTALADO','APP'];
const components=[comp('c1','040-001',1000,1250,1.25),comp('c2','040-002',1000,300,.3,'SIM','SIM'),comp('c3','040-002',null,null,null)];
const sos=[['s1','040-001','2026-10-01','Hidráulico','Bomba','Vermelho','PENDENTE','91','1','SOS_DB','SIM'],['s2','040-002','2026-11-01','Freio','Freio','Amarelo','PENDENTE','','','SOS_DB','SIM'],['s3','040-002','2026-11-01','Freio','Freio','Verde','TRATADO','','','SOS_DB','NÃO']];
const data={orders,notes,reserves,assets,components,sos,links:[{order:'1',note:'91'},{order:'2',note:'91'},{order:'1',note:'92'}],hasNotes:true,hasMB24:true,asOf:'2026-12-17'};
const prepared=C.prepare(data), A=id=>{const def=C.byId.get(id);assert.ok(def,id);return C.aggregate(prepared,def)}, group=(res,label,unit)=>res.rows.find(r=>r.label===label&&(!unit||r.unit===unit));
assert.equal(C.catalog.length,1205);assert.equal(new Set(C.catalog.map(d=>d.id)).size,C.catalog.length);
assert.equal(group(A('os:fleet'),'Frota A').value,3);
assert.equal(group(A('actual:system'),'Hidráulico','BRL').value,200);assert.equal(group(A('actual:system'),'Freio','USD').value,40);
assert.equal(group(A('variance:fleet'),'Frota A','BRL').value,-100);
assert.equal(group(A('noteCoverage:fleet'),'Frota A').value,100*2/3);
assert.equal(A('notes:month').rows.reduce((s,r)=>s+r.value,0),3);assert.equal(A('noteOrphan:priority').rows.reduce((s,r)=>s+r.value,0),1);
assert.equal(group(A('reducedQty:material'),'M01','UN').value,3);assert.equal(group(A('reducedQty:material'),'M01','KG').value,6);assert.equal(A('reducedQty:material').excludedUnit,1);
assert.equal(group(A('openQty:material'),'M01','UN').value,3);assert.equal(A('openQty:material').rows.some(r=>r.label==='M03'),false);
assert.equal(group(A('lifeExceededRate:fleet'),'Frota B').value,0);assert.equal(group(A('lifeExceededRate:fleet'),'Frota B').n,1);
assert.equal(group(A('pmDueRate:fleet'),'Frota A').value,100);assert.equal(A('pmDueRate:fleet').rows.some(r=>r.label==='Não informado'),false);
assert.equal(group(A('repeatRate:fleet'),'Frota A').value,50);assert.equal(group(A('systemCoverage:fleet'),'Frota B').value,50);
assert.equal(A('cycleDays:fleet').eligible,3);assert.equal(group(A('cycleDays:fleet'),'Frota A').value,7.5);
assert.equal(A('os:month').excludedDimension,1);
assert.equal(A('scatter:real-plan').rows.length,4);assert.deepEqual([...A('scatter:real-plan').units],['BRL','USD']);
const filtered=C.prepare(data,{orders:[orders[0]],notes:[notes[0],notes[1]],res:[reserves[0]],filtered:true,scope:'linked'});
assert.equal(filtered.rows.assets.length,1);assert.equal(filtered.rows.components.length,1);assert.equal(filtered.rows.sos.length,1);
assert.equal(C.aggregate(C.prepare({...data,hasMB24:false}),C.byId.get('withReduced:fleet')).rows.length,0);
assert.equal(C.aggregate(C.prepare({...data,hasNotes:false}),C.byId.get('notes:month')).unavailable,'IW29 não carregada.');
// Every definition must resolve, produce only finite valid measured values, and render every compatible visual option.
let graphs=0,modes=new Set();for(const def of C.catalog){const out=C.aggregate(prepared,def);assert.ok(out.eligible<=out.total,def.id);for(const r of out.rows){assert.ok(Number.isFinite(r.value),def.id);assert.ok(r.n<=r.total,def.id)}for(const unit of out.units){const rows=out.rows.filter(r=>r.unit===unit);for(const mode of C.modes(def,rows)){const built=U.buildOptions(def,rows,mode,15,unit);assert.ok(built.option.series.length>0,def.id+' '+mode);assert.ok(built.visible<=built.possible);graphs++;modes.add(mode)}}}
// Explicit test for box plot (sample >=4) and negative-cost display option.
const extended={...data,orders:Array.from({length:5},(_,i)=>({...shared,id:String(100+i),costReal:i+1,costPlan:2}))};
const box=C.aggregate(C.prepare(extended),C.byId.get('actual:fleet:box'));assert.deepEqual([...box.rows[0].box],[1,2,3,4,5]);assert.equal(U.buildOptions(C.byId.get('actual:fleet:box'),box.rows,'boxplot',15,'BRL').option.series[0].type,'boxplot');
assert.ok(!C.modes(C.byId.get('variance:fleet'),A('variance:fleet').rows).includes('donut'));
assert.ok(C.modes(C.byId.get('os:fleet'),A('os:fleet').rows).includes('pareto'));
console.log('PASS: '+C.catalog.length+' definições únicas, '+graphs+' opções renderizáveis no conjunto sintético, '+modes.size+' tipos no conjunto. Moedas, UM, vínculos, nulos, períodos, snapshot e boxplot validados.');
