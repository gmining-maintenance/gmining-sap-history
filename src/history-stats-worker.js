'use strict';
importScripts('history-analytics.js','history-statistics.js');
self.onmessage=e=>{
 const {rows,view,dimension,field,minN,dateField,window:days}=e.data;
 try{
  const S=SAPStats,E=SAPAnalytics;let result;
  switch(view){
   case 'distribution':result=S.distributions(rows,dimension,field,minN);break;
   case 'correlation':result=S.correlation(rows);break;
   case 'trend':result=S.trend(rows,dateField);break;
   case 'recurrence':result=S.recurrenceStats(E.recurrence(rows,dateField,days),days);break;
   case 'fleet':result=S.fleetComparison(rows);break;
   default:throw Error('Análise inválida');
  }
  self.postMessage({ok:true,result});
 }catch(err){self.postMessage({ok:false,error:err.message||String(err)})}
};