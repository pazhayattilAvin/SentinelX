import {sensors, DAY, kindFor} from './core.js';

function split(line) {
 if(!line.includes('"'))return line.split(',');
 let inside=false,arr=[],v='';
 for(let i=0;i<line.length;i++){
  const c=line[i];
  if(c==='"'){
   if(inside&&line[i+1]==='"'){v+='"';i++}else inside=!inside;
  }else if(c===','&&!inside){arr.push(v);v=''}else v+=c;
 }
 if(inside)throw Error('Each CSV record must occupy a single line. Check the quotation marks.');
 arr.push(v);
 return arr;
}
const schema=['timestamp','machine_id',...sensors.map(x=>x[0])];
const aliases={timestamp:['datetime','time','date_time'],machine_id:['machine','asset_id'],temperature:['temperature_c','temperature_celsius','temp'],power_consumption:['power','power_kw','power_consumption_kw'],pressure:['pressure_bar'],coolant_temperature:['coolant_temp','coolant_temperature_c'],rpm:['speed_rpm']};
const width=8,chunk=4096;
function newMachine(id,line,type) {
 const kind=kindFor(type);
 const suffix=id.match(/\d+$/)?.[0];
 const label=type?.replaceAll('_',' ').trim();
 const name=label?(label.match(/\d+$/)?label:label+' '+(suffix?suffix.replace(/^0+(?=\d\d)/,''):id)):id;
 return {id,kind,line,name,blocks:[],length:0};
}
function parseTime(value){
 if(!value)return NaN;
 if(/^\d{10}(\d{3})?$/.test(value))return Number(value)*(value.length===10?1000:1);
 if(!/^\d{4}-\d\d-\d\d(?:[ T]\d\d:\d\d.*)?$/.test(value))return NaN;
 const [y,m,d]=value.slice(0,10).split('-').map(Number);
 if(!m||m>12||!d||d>new Date(Date.UTC(y,m,0)).getUTCDate())return NaN;
 return Date.parse(value.replace(' ','T'));
}
export async function parseCSV(file,progress=()=>{}) {
 const machines=new Map();
 let header,ix,idLine,type,lab,raw,rows=0,skipped=0,units=0;
 const firstBad=[];
 function parseLine(l){
  if(!l.trim())return;
  const cells=split(l);
  if(!header){
   header=cells.map(x=>x.trim().toLowerCase().replace(/[\s-]+/g,'_'));
   const col=k=>header.findIndex(h=>h===k||aliases[k]?.includes(h));
   ix=schema.map(col);
   const missing=schema.filter((_,i)=>ix[i]===-1);
   if(missing.length)throw Error('Missing columns — '+missing.join(', ')+'. Check the CSV template.');
   idLine=header.findIndex(h=>['line','line_id','production_line','production_line_id'].includes(h));
   type=col('machine_type');lab=col('failure_within_24h');raw=col('failure');
   return;
  }
  const id=cells[ix[1]]?.trim(),stamp=parseTime(cells[ix[0]]?.trim());
  const v=ix.slice(2).map(i=>cells[i]?.trim()?Number(cells[i]):NaN);
  if(!id||!Number.isFinite(stamp)||v.some(x=>!Number.isFinite(x)||Math.abs(x)>1e7)||cells.length!==header.length){
   if(firstBad.length<3)firstBad.push(rows+skipped+2);
   skipped++;return;
  }
  if(++rows>1500000)throw Error('This import supports up to 1.5 million records. Split the file by date.');
  if(!machines.has(id)){
   if(machines.size>=300)throw Error('This import supports up to 300 machines.');
   const line=cells[idLine]?.trim()||'Unassigned';
   if(id.length>90||line.length>90||cells[type]?.length>90)throw Error('Machine and line names must be under 91 characters.');
   machines.set(id,newMachine(id,line,cells[type]?.trim()));
  }
  const m=machines.get(id);
  const offset=m.length++%chunk;
  if(!offset)m.blocks.push(new Float64Array(chunk*width));
  let label=cells[lab!==-1?lab:raw]?.trim().toLowerCase();
  label=['1','true','1.0'].includes(label)?1:['0','false','0.0'].includes(label)?0:-1;
  m.blocks.at(-1).set([stamp,...v,label],offset*width);
 }
 const reader=file.stream().pipeThrough(new TextDecoderStream()).getReader();
 let carry='';
 for(;;){
  const {value,done}=await reader.read();if(done)break;
  units+=value.length;
  const lines=(carry+value).split(/\r?\n/);carry=lines.pop();
  if(carry.length>1000000)throw Error('Expected a UTF-8 CSV with one record per line.');
  for(const l of lines)parseLine(l);
  progress(Math.min(80,Math.floor(units/file.size*80)));
 }
 if(carry)parseLine(carry);
 if(!rows)throw Error('No usable records. Check timestamps, sensor values and the file format.');
 const labelSource=lab>=0?'failure_within_24h':raw>=0?'failure':'none';
 let min=Infinity,max=-Infinity,labels=0,positives=0,duplicates=0;
 const fleet=[],data=new Float64Array(rows*width);
 for(const m of machines.values()){
  const {blocks,length,...meta}=m;
  const value=(i,c=0)=>blocks[Math.floor(i/chunk)][i%chunk*width+c];
  const order=Uint32Array.from({length},(_,i)=>i);
  if(order.some((v,i)=>i>0&&value(i)<value(i-1)))order.sort((a,b)=>value(a)-value(b));
  let next=Infinity,tail=value(order[length-1]),latest=[],prev=Infinity;
  for(let k=length-1;k>=0;k--){
   const i=order[k],t=value(i);
   if(prev===t){duplicates++;continue}
   prev=t;
   const row=blocks[Math.floor(i/chunk)].subarray(i%chunk*width,i%chunk*width+7);
   if(t>=tail-DAY&&latest.length<10000)latest.push(Array.from(row));
   const y=value(i,7);
   let label=y;
   // Derive events in (t, t + 24h] within this machine only. Require a complete horizon.
   if(labelSource==='failure'){
    label=t>tail-DAY||y<0?-1:Number(next<=t+DAY);
    if(y===1)next=t;
   }
   if(label<0||labelSource==='none')continue;
   data.set(row,labels*width);data[labels*width+7]=label;
   labels++;positives+=label;min=Math.min(min,t);max=Math.max(max,t);
  }
  fleet.push({...meta,rows:latest.reverse()});
 }
 progress(85);
 return {fleet,data,labels,positives,min,max,rows,skipped,duplicates,firstBad,labelSource};
}

// Minimal ridge-regularized logistic regression. No future-looking fields are used as inputs.
function solve(H,b){
 for(let i=0;i<7;i++){
  const d=H[i][i];
  for(let j=i;j<7;j++)H[i][j]/=d;
  b[i]/=d;
  for(let k=0;k<7;k++)if(k!==i){
   const f=H[k][i];b[k]-=f*b[i];
   for(let j=i;j<7;j++)H[k][j]-=f*H[i][j];
  }
 }
 return b;
}
export function train(dataset,progress=()=>{}){
 const {data,labels,min,max}=dataset;
 const split=max-(max-min)*.2,stop=split-DAY;
 if(labels<100||stop<=min)return {reason:'Training needs at least 100 labelled rows spread across several days.'};
 let trainN=0,testN=0,pos=0,testPos=0;
 const sample=new Uint32Array(Math.min(75000,labels));
 let seed=1337;
 for(let i=0;i<labels*width;i+=width){
  if(data[i]<stop){
   trainN++;pos+=data[i+7];
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const j=trainN<=sample.length?trainN-1:Math.floor(seed/4294967296*trainN);
   if(j<sample.length)sample[j]=i;
  }else if(data[i]>=split){testN++;testPos+=data[i+7]}
 }
 if(trainN<60||testN<20||pos<5||trainN-pos<5||!testPos||testPos===testN)return {reason:'The time split needs both failure and normal examples in training and testing, with a 24-hour gap.'};
 const size=Math.min(trainN,sample.length),mean=Array(6).fill(0),sd=mean.slice(),w=Array(7).fill(0);
 let samplePos=0;
 for(let j=0;j<size;j++){
  const off=sample[j];samplePos+=data[off+7];
  for(let k=0;k<6;k++)mean[k]+=data[off+k+1]/size;
 }
 if(!samplePos||samplePos===size)return {reason:'Training sample contains only one class.'};
 for(let j=0;j<size;j++)for(let k=0;k<6;k++)sd[k]+=(data[sample[j]+k+1]-mean[k])**2/size;
 for(let k=0;k<6;k++)sd[k]=Math.sqrt(sd[k])||1;
 const x=[1,0,0,0,0,0,0];
 function predict(i){
  let a=w[0];for(let k=1;k<=6;k++){x[k]=(data[i+k]-mean[k-1])/sd[k-1];a+=w[k]*x[k]}
  return 1/(1+Math.exp(-a));
 }
 for(let it=0;it<14;it++){
  const H=Array.from({length:7},()=>Array(7).fill(0)),g=Array(7).fill(0);
  for(let j=0;j<size;j++){
   const off=sample[j],p=predict(off),e=data[off+7]-p,r=p*(1-p);
   for(let k=0;k<7;k++){
    g[k]+=x[k]*e;
    for(let n=0;n<=k;n++)H[k][n]+=x[n]*x[k]*r;
   }
  }
  for(let k=0;k<7;k++){
   for(let n=0;n<k;n++)H[n][k]=H[k][n];
   H[k][k]+=k?1:1e-7;if(k)g[k]-=w[k];
  }
  const delta=solve(H,g);for(let k=0;k<7;k++)w[k]+=delta[k];
  progress(86+it);
  if(Math.max(...delta.map(Math.abs))<1e-6)break;
 }
 if(!w.every(Number.isFinite))return {reason:'Training did not converge. Review the sensor ranges.'};
 let tp=0,fp=0,fn=0,tn=0;
 for(let i=0;i<labels*width;i+=width)if(data[i]>=split){
  if(predict(i)>=.5){if(data[i+7])tp++;else fp++}
  else if(data[i+7])fn++;else tn++;
 }
 return {bias:w[0],weights:w.slice(1),mean,sd,training:size,positives:samplePos,testN,split,tp,fp,fn,tn,source:dataset.labelSource,demo:false};
}
export async function ingest(file,progress=()=>{}){
 const d=await parseCSV(file,progress);
 const {data,min,max,...info}=d;
 const trained=d.labels?train(d,progress):{reason:'No usable failure labels in the file.'};
 return {...info,filename:file.name,trained};
}
