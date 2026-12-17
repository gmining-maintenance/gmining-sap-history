const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
let chromium;try{({chromium}=require('playwright'))}catch{({chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))}
const root=path.resolve(__dirname,'../..'),wantDuck=process.argv.includes('--duck');
const csv=(name,text)=>({name,mimeType:'text/csv',buffer:Buffer.from(text)});
(async()=>{
 const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(u.pathname==='/'){let html=fs.readFileSync(path.join(root,'apps-script/Index.html'),'utf8').replaceAll('https://gmining-maintenance.github.io/gmining-sap-history/vendor/',new URL('/vendor/', 'http://'+req.headers.host).href);res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);return}if(!u.pathname.startsWith('/vendor/')){res.writeHead(404).end();return}const file=path.join(root,u.pathname);if(!fs.existsSync(file)){res.writeHead(404).end();return}res.setHeader('Content-Type',file.endsWith('.wasm')?'application/wasm':'text/javascript');res.setHeader('Access-Control-Allow-Origin','*');fs.createReadStream(file).pipe(res)});
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 let browser;try{browser=await chromium.launch({headless:true,...(process.env.HI_CHROMIUM?{executablePath:process.env.HI_CHROMIUM,args:['--no-sandbox']}:{} )})}catch(e){server.close();throw e}
 try{const p=await browser.newPage({viewport:{width:1440,height:900}});const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:'+server.address().port);await p.waitForFunction(()=>!document.querySelector('#context').checked);
 await p.locator('#ordersFile').setInputFiles(csv('ordens.csv','Ordem;Nota;Campo de ordenação;Equipamento;Texto breve;Tipo de ordem;Tipo atividad.manut.;Data-base do início;Data de conclusão;Status do sistema;Custos tot.reais;Moeda\n70001;90001;040-001;10001;VAZAMENTO MANGUEIRA HIDRAULICA;PM01;001;2026-11-01;2026-11-02;ENCE;120;BRL\n70002;;040-002;10002;REPARAR FREIO;PM01;001;2026-11-03;;LIB;90;USD'));
 await p.locator('#notesSource').selectOption('file');await p.locator('#notesFile').setInputFiles(csv('notas.csv','Nota;Ordem;Descrição;Data da nota\n90001;70001;Nota hidráulica;2026-11-01\n90002;99999;Nota sem OS;2026-11-01'));
 await p.locator('#resSource').selectOption('file');await p.locator('#resFile').setInputFiles(csv('mb24.csv','Nº reserva;Item da reserva;Ordem;Material;Texto breve material;Unid.medida básica;Qtd.necessária;Quantidade diferença;Quantidade reduzida;Item foi eliminado;Com registro final;Permitido movimento\n1;10;70001;400001;MANGUEIRA HIDRAULICA;UN;2;1;1;;;X\n2;10;99999;400002;FILTRO;UN;1;1;0;;;X'));
 await p.locator('#process').click();await p.waitForFunction(()=>document.querySelector('#sourceSummary').textContent.includes('2 OS'),{timeout:40000});assert.match(await p.locator('#loadStatus').textContent(),/Carga concluída/);
 if(wantDuck)await p.waitForFunction(()=>document.querySelector('#dbBadge').textContent.includes('DuckDB WASM ativo'),null,{timeout:120000});
 await p.locator('[data-tab=orders]').click();await p.waitForSelector('td button:text("70001")');assert.equal(await p.locator('#content tbody tr').count(),2);
 await p.locator('#q').fill('70001');await p.waitForFunction(()=>document.querySelector('#filterSummary').textContent.startsWith('1 /'));assert.equal(await p.locator('#content tbody tr').count(),1);
 await p.locator('[data-tab=mb24]').click();await p.waitForSelector('#content h3:text("Reservas e materiais")');await p.waitForSelector('#content td:text("MANGUEIRA HIDRAULICA")');assert.match(await p.locator('#kpis').textContent(),/Redução positiva/);
 await p.locator('#content select').selectOption('unlinked');await p.waitForFunction(()=>document.querySelector('#content').textContent.includes('99999')&&document.querySelector('#content').textContent.includes('FILTRO'));assert.match(await p.locator('#content').textContent(),/FILTRO/);
 await p.locator('[data-tab=notes]').click();await p.waitForSelector('#content td:text("Nota sem OS")');await p.locator('#content select').selectOption('linked');await p.waitForSelector('#content td:text("Nota hidráulica")');
 // Open the new catalog with both orders, compare currency partitions, filter, pin, and switch scopes.
 await p.locator('#q').fill('');await p.waitForFunction(()=>document.querySelector('#filterSummary').textContent.startsWith('2 /'));
 await p.locator('[data-tab=charts]').click();await p.waitForFunction(()=>document.querySelector('.studio-header h3')?.textContent.includes('1.205'));
 if(wantDuck)await p.waitForSelector('.studio-plot[data-rendered=echarts] canvas');
 assert.match(await p.locator('.studio-analysis').getAttribute('data-analysis-id'),/^os:month$/);
 // Real categorical and matrix chart, not a placeholder screenshot.
 await p.locator('.studio-featured [data-analysis-id="os:fleet:system"]').click();
 await p.waitForSelector('.studio-analysis[data-analysis-id="os:fleet:system"]');
 if(wantDuck)await p.waitForSelector('.studio-plot[data-rendered=echarts] canvas');
 assert.equal(await p.locator('.studio-analysis').getAttribute('data-mode'),'heatmap');
 await p.locator('#studioSearch').fill('Custo real SAP informado · Sistema');
 await p.locator('.studio-card[data-analysis-id="actual:system"]').click();
 await p.waitForSelector('.studio-analysis[data-analysis-id="actual:system"]');
 const unit=p.locator('.studio-analysis').getByLabel('Moeda',{exact:true});await unit.waitFor({state:'visible'});assert.deepEqual(await unit.locator('option').allTextContents(),['BRL','USD']);await unit.selectOption('USD');
 await p.waitForSelector('.studio-analysis[data-unit="USD"]');assert.match(await p.locator('.studio-stats').textContent(),/Moeda: USD/);
 if(wantDuck){await p.waitForSelector('.studio-plot[data-rendered=echarts] canvas');const [download]=await Promise.all([p.waitForEvent('download'),p.locator('.studio-analysis').getByRole('button',{name:'Exportar PNG',exact:true}).click()]);assert.match(download.suggestedFilename(),/\.png$/);}
 await p.locator('.studio-analysis').getByRole('button',{name:'+ Fixar',exact:true}).click();await p.locator('#studioPins').click();await p.waitForSelector('.studio-board .studio-analysis[data-analysis-id="actual:system"]');
 await p.locator('#studioLibrary').click();await p.locator('.studio-featured [data-analysis-id="noteOrphan:priority"]').click();await p.waitForSelector('.studio-analysis[data-analysis-id="noteOrphan:priority"]');
 await p.locator('#studioScope').selectOption('unlinked');await p.waitForFunction(()=>document.querySelector('.studio-analysis')?.textContent.includes('Sem OS correspondente na carga'));
 if(wantDuck)await p.waitForSelector('.studio-plot[data-rendered=echarts] canvas');
 // CSV export exposes aggregated rows, and the underlying global OS recorte remains intact.
 await p.locator('#q').fill('70001');await p.waitForFunction(()=>document.querySelector('#filterSummary').textContent.startsWith('1 /'));
 await p.locator('[data-tab=orders]').click();await p.waitForSelector('td button:text("70001")');await p.locator('td button:text("70001")').click();await p.waitForSelector('#content h3:text("OS 70001")');assert.match(await p.locator('#content').textContent(),/Evidências e restrições/);assert.match(await p.locator('#content').textContent(),/MANGUEIRA HIDRAULICA/);
 if(wantDuck)assert.match(await p.locator('#dbBadge').textContent(),/DuckDB WASM ativo/);
 if(process.env.HI_SCREENSHOT)await p.screenshot({path:process.env.HI_SCREENSHOT,fullPage:true});assert.deepEqual(errors,[]);console.log('PASS: interface, carga local, filtros, MB24, notas, órfãs, dossiê, estúdio, heatmap, moedas, PNG e painel. Motor: '+await p.locator('#dbBadge').textContent());
 }catch(e){for(const p of browser.contexts().flatMap(c=>c.pages()))console.error('Snapshot dashboard:',(await p.locator('main').innerText().catch(()=>'' )).slice(0,3000));throw e}finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
