/* SQL contract: only fixed identifiers, parameterized filter values. */
export const dimensions=['type','activity','nature','stage','usr','family','asset','system','component','symptom','intervention','confidence','materialConfidence','technicalScope','materialContext','priorityText','workCenter','planner','currency'];
export const dates=['entry','planned','released','closed','actualStart','actualEnd'];
export const missing='Não informado';
export function buildWhere({dateField='entry',from='',to='',q='',selected={}}={}){
  const df=dates.includes(dateField)?dateField:'entry', parts=[],params=[];
  const add=(sql,value)=>{parts.push(sql);params.push(value)};
  if(from)add('"'+df+'" >= ?',from);
  if(to){parts.push('"'+df+'" <> \'\'');add('"'+df+'" <= ?',to)}
  for(const [key,value] of Object.entries(selected))if(dimensions.includes(key)&&value)add('"'+key+'" = ?',value);
  if(q)add('contains(search_text, ?)',q);
  return {where:parts.length?' WHERE '+parts.join(' AND '):'',params};
}
export function matchesFilter(row,{dateField='entry',from='',to='',q='',selected={}}={},norm){
  const d=row[dates.includes(dateField)?dateField:'entry'];
  return !(from&&(!d||d<from))&&!(to&&(!d||d>to))&&Object.entries(selected).every(([k,v])=>!dimensions.includes(k)||!v||(row[k]||missing)===v)&&(!q||norm([row.id,row.note,row.description,row.tag,row.object,row.fl,row.equipment].join(' ')).includes(q));
}
export function projection(rows,norm){
  const fields={rid:Int32Array.from(rows,(_,i)=>i),search_text:rows.map(r=>norm([r.id,r.note,r.description,r.tag,r.object,r.fl,r.equipment].join(' ')))};
  for(const k of dimensions)fields[k]=rows.map(r=>r[k]||missing);
  for(const k of dates)fields[k]=rows.map(r=>r[k]||'');
  fields.costReal=rows.map(r=>Number.isFinite(r.costReal)?r.costReal:null);
  fields.costPlan=rows.map(r=>Number.isFinite(r.costPlan)?r.costPlan:null);
  return fields;
}
export function pivotQuery(filters,dimension,metric){
  if(!dimensions.includes(dimension))throw Error('Dimensão inválida');
  const expr={count:'count(*)',real:'sum("costReal")',plan:'sum("costPlan")',mean:'avg("costReal")',median:'median("costReal")'}[metric];
  if(!expr)throw Error('Métrica inválida');
  const {where,params}=buildWhere(filters);
  const extra=metric==='count'?'':', count('+ (metric==='plan'?'"costPlan"':'"costReal"') +') AS covered';
  // Monetary groups are separated by currency, including unknown currency.
  const currency=metric==='count'||dimension==='currency'?'':', "currency"';
  return {sql:'SELECT "'+dimension+'" AS label'+currency+', '+expr+' AS value'+extra+' FROM orders'+where+' GROUP BY "'+dimension+'"'+currency+' ORDER BY value DESC NULLS LAST, label'+currency,params};
}

