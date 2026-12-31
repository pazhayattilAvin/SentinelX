import baseline from './baseline.js';
export {baseline};
export const DAY=86400000, STEP=300000;
export const sensors=[
 ['temperature','Temperature','°C',1,'thermo',85],
 ['vibration','Vibration','',3,'wave',.8],
 ['pressure','Pressure','bar',2,'gauge',7.5],
 ['rpm','RPM','rpm',0,'rotate',2200],
 ['power_consumption','Power','kW',1,'bolt',11],
 ['coolant_temperature','Coolant','°C',1,'drop',65]
];
export const kinds=['CNC Mill','Robotic Arm','Air Compressor','Induction Motor'];
export const states=['Healthy','Warning','Critical'];
export const pad=n=>String(n).padStart(2,'0');
export function kindFor(name=''){
 const s=name.toLowerCase();
 return /cnc|mill|lathe/.test(s)?0:/robot|arm/.test(s)?1:/compress/.test(s)?2:/motor/.test(s)?3:-1;
}
export function contributions(row,model){
 return model.weights.map((w,i)=> w*(row[i+1]-model.mean[i])/model.sd[i]);
}
export function score(row,model){
 let sum=model.bias;
 for(let i=0;i<model.weights.length;i++)sum+=model.weights[i]*(row[i+1]-model.mean[i])/model.sd[i];
 return Math.min(99.9,Math.max(.1,Math.round(1000/(1+Math.exp(-sum)))/10));
}
export const severity=(risk,cfg)=>risk>=cfg.critical?2:risk>=cfg.warn?1:0;
export const recent=(rows,hour)=>rows.filter(r=>r[0]>=rows.at(-1)[0]-hour*3600000);
export function ranked(fleet,model,cfg){
 return fleet.map(m=>{
  const last=m.rows.at(-1),risk=score(last,model);
  return {...m,last,risk,state:severity(risk,cfg)};
 }).sort((a,b)=>b.risk-a.risk||a.id.localeCompare(b.id));
}
export function history(fleet,model,cfg){
 const end=Math.max(...fleet.map(m=>m.last[0]));
 const out=[],idx=fleet.map(()=>-1);
 for(let j=0;j<=288;j++){
  const date=end-(288-j)*STEP;let risk=0,counts=[0,0,0],num=0;
  fleet.forEach(({rows},i)=>{
   while(rows[idx[i]+1]?.[0]<=date)idx[i]++;
   const row=rows[idx[i]];
   if(!row||date-row[0]>3600000&&j!==288)return;
   const p=score(row,model);risk+=p;num++;counts[severity(p,cfg)]++;
  });
  if(num)out.push([date,100-risk/num,...counts]);
 }
 return out;
}
function noise(m,t,k){
 let v=Math.imul(77773+m*2689,199903+t*8313+k*79);
 v=Math.imul(v^(v>>>16),0x45d9f3b);
 v=Math.imul(v^(v>>>16),0x45d9f3b);
 return ((v^(v>>>16))>>>0)/2147483648-1;
}
const path=[59,60,58,64,62,65,69,73,71,72,67,65,64,62,66,65,68,74,75,71,70,76,79,81,77,79,72,70,67,70,69,72,75,78,81,79,80,83,89,86,84,87,81,84,82,86,89,88,92];
function demoReading(i,t,date){
 const n=k=>noise(i,t,k),sin=Math.sin;
 let z=(sin(i*4.6+t/32)*.45+sin(t/11+i*19)*.24+sin(t/5+i)*.12+.18*n(5)+.13*sin(i*25));
 const no=[4,11,6,17,9].indexOf(i);
 let temp;
 if(no===0){
  let f=Math.max(0,Math.min(48,t/6)),a=Math.floor(f);
  temp=path[a]+((path[a+1]??92)-path[a])*(f-a)+.8*sin(t*.65)+n(4)*1.45+(t>288?sin((t-288)/5)*3:0);
  z=(temp-65)/23;
 }else{
  const base=[0,.97,.79,.735,.68][no]??(.06+.13*sin(i*5));
  const mix=Math.max(.05,Math.min(1,Math.abs(t-288)/36));
  z=base+z*mix+(no<0?z*.2:0)+sin(Math.max(0,t-288)/24+i)*.016;
  temp=65+24*z+n(4)*1.7;
 }
 return [date,temp,.23+.61*z+n(6)*.033,5.1+1.85*z+n(7)*.21,1420+470*z+n(8)*88,5.85+4.1*z+n(9)*.49,38+20*z+n(10)*1.52];
}
export function simulate(epoch,step=0){
 return Array.from({length:20},(_,index)=>{
  const i=index+1,kind=[3,1,2,0,3,1,0,2,0,1,2,3,0,2,1,3,3,1,2,0][index];
  return {id:'M-'+String(i).padStart(3,'0'),name:kinds[kind]+' '+pad(i),kind,line:'Line '+pad(1+Math.floor(index/4)),
   rows:Array.from({length:289},(_,j)=>demoReading(i,j+step,epoch+(step+j-288)*STEP))};
 });
}
export function csvCell(v){
 const str=String(v??'');
 return '"'+(typeof v==='string'&&/^[\s]*[=+@-]/.test(str)?"'":"")+str.replaceAll('"','""')+'"';
}
export function csvOut(rows){
 return rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
}
