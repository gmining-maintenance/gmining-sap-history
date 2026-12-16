'use strict';
importScripts('../vendor/xlsx.full.min.js','history-semantic.js','history-analytics.js','history-relations.js');
self.onmessage=async e=>{
  if(e.data?.type!=='load')return;
  let started=performance.now(),batches=[],relational=[],ignored=[];
  try{
    const files=e.data.files;
    for(let i=0;i<files.length;i++){
      const f=files[i];self.postMessage({type:'progress',message:'Lendo arquivo '+(i+1)+' de '+files.length+'…'});
      const wb=XLSX.read(await f.arrayBuffer(),{type:'array',cellDates:false,dense:true});
      for(const name of wb.SheetNames){
        self.postMessage({type:'progress',message:'Normalizando aba '+name+'…'});
        const matrix=XLSX.utils.sheet_to_json(wb.Sheets[name],{header:1,raw:true,defval:'',blankrows:true});
        const source=f.name+' / '+name, related=SAPRelations.read(matrix,source);
        if(related){relational.push(related);continue;}
        const result=SAPAnalytics.read(matrix,source);
        if(result)batches.push(result);else ignored.push(name);
      }
    }
    if(!batches.length)throw Error('Nenhuma aba com Ordem, Texto breve e Tipo de ordem reconhecida.');
    const data=SAPAnalytics.merge(batches);
    if(!data.rows.length)throw Error('Nenhuma ordem válida encontrada.');
    data.relations=SAPRelations.create(data.rows,relational);
    self.postMessage({type:'progress',message:'Cruzando evidências de ordens, notas, materiais e kits…'});
    SAPRelations.enrichMaterials(data.rows,data.relations);
    self.postMessage({type:'loaded',data,ignored:ignored.length,etlMs:performance.now()-started});
  }catch(err){self.postMessage({type:'error',message:err.message||String(err)})}
};


