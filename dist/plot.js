import {clock,safe,dateTime} from './ui.js';
import {sensors,recent} from './core.js';
export const valueText=(value,i)=>value.toFixed(sensors[i][3])+(sensors[i][2]==='°C'?'':sensors[i][2]?' ':'')+sensors[i][2];
export function drawPlot(el,m,index,period,threshold){
 if(!el)return;
 const w=el.clientWidth,h=el.clientHeight;
 if(w<80||h<80)return;
 const points=recent(m.rows,period), sensor=sensors[index];
 const unit=sensor[2]==='°C'?'°C':'';
 let max=-Infinity,min=Infinity;
 for(const p of points){max=Math.max(max,p[index+1]);min=Math.min(min,p[index+1])}
 if(max-min<.001){max+=.1;min-=.1}
 const ideal=(max-min)/4;
 const power=Math.pow(10,Math.floor(Math.log10(ideal)));
 const step=[1,2,2.5,5,10].map(x=>x*power).find(x=>x>=ideal);
 let hi=Math.ceil(max/step)*step,lo=Math.floor(min/step)*step;
 if(hi-max<step*.08)hi+=step;
 if(min-lo<step*.05)lo-=step;
 if(threshold>hi&&threshold-hi<step*.6)hi+=step;
 if((hi-lo)/step<4)lo-=step;
 const start=points[0][0],end=points.at(-1)[0];
 const left=Math.max(47,10+(Math.max(String(Math.round(hi)).length,String(Math.round(lo)).length)+unit.length)*8),right=w-13,top=16,bottom=h-30;
 const X=t=>start===end?(right+left)/2:left+(t-start)/(end-start)*(right-left), Y=v=>bottom-(v-lo)/(hi-lo)*(bottom-top);
 let html='<svg width="'+w+'" height="'+h+'" aria-hidden="true"><defs><linearGradient id="shade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#3772ff" stop-opacity=".23"/><stop offset=".97" stop-color="#3772ff" stop-opacity=".015"/></linearGradient></defs>';
 const decimals=Math.max(0,Math.ceil(-Math.log10(step)))+((step/power===2.5&&power<=1)?1:0);
 for(let k=0;k<=Math.round((hi-lo)/step);k++){
  const v=lo+step*k,y=Y(v);
  html+='<text x="'+(left-9)+'" y="'+(y+4)+'" text-anchor="end">'+v.toFixed(Math.min(5,decimals))+unit+'</text><path d="M'+left+' '+y+'H'+right+'" stroke="#e2e7ef" stroke-dasharray="3 4"/>';
 }
 const ticks=w<420?4:w<610?6:8;
 for(let n=0;n<=ticks;n++){
  if(n&&start===end)break;
  const time=start+(end-start)*n/ticks;
  const x=X(time);
  html+='<text text-anchor="'+(n===ticks?'end':'middle')+'" x="'+(n===ticks?x+8:x)+'" y="'+(h-5)+'">'+clock(time)+'</text>';
 }
 let path='';
 points.forEach((p,i)=>{path+=(i?'L':'M')+X(p[0]).toFixed(1)+','+Y(p[index+1]).toFixed(1)});
 html+='<path d="'+path+'L'+X(end)+','+bottom+'H'+X(start)+'Z" fill="url(#shade)"/>';
 if(threshold>lo&&threshold<hi){
  const y=Y(threshold);
  html+='<path d="M'+left+' '+y+'H'+right+'" stroke="#f38d27" stroke-width="1.4" stroke-dasharray="6 5"/>';
 }
 const yy=Y(points.at(-1)[index+1]);
 html+='<path d="'+path+'" stroke="#2664f5" stroke-width="2.45" fill="none" stroke-linejoin="round" stroke-linecap="round"/><circle cx="'+X(end)+'" cy="'+yy+'" r="8" fill="#2964ff" fill-opacity=".15"/><circle cx="'+X(end)+'" cy="'+yy+'" r="4.4" fill="#2460f6" stroke="white" stroke-width="1.7"/></svg><div class="cross"></div><div class="pin"></div><div class="tooltip"></div>';
 el.innerHTML=html;
 el.setAttribute('aria-label',sensor[1]+' trend for '+m.name+'. Latest '+valueText(points.at(-1)[index+1],index)+'. Low '+valueText(min,index)+', high '+valueText(max,index)+'. Use the left and right keys for readings.');
 let active=points.length-1;
 function show(){
  el.classList.add('hover');
  const p=points[active],x=X(p[0]),y=Y(p[index+1]);
  el.style.setProperty('--x',x+'px');el.style.setProperty('--y',y+'px');
  const tip=el.querySelector('.tooltip');
  tip.innerHTML='<div>'+safe(dateTime(p[0]))+'</div><strong>'+valueText(p[index+1],index)+'</strong>';
  tip.style.left=Math.min(w-tip.offsetWidth,Math.max(0,x-tip.offsetWidth/2))+'px';
  tip.style.top=(y<80?y+14:y-74)+'px';
 }
 el.onpointermove=e=>{
  const dx=e.clientX-el.getBoundingClientRect().left;
  let a=0,b=points.length-1;
  while(a<b){const mid=(a+b)>>1;
   if((X(points[mid][0])+X(points[mid+1][0]))/2<dx)a=mid+1;else b=mid;
  }
  active=a;show();
 };
 el.onpointerleave=el.onblur=()=>el.classList.remove('hover');
 el.onkeydown=e=>{
  if(['ArrowLeft','ArrowRight'].includes(e.key)){
   e.preventDefault();active=Math.min(points.length-1,Math.max(0,active+(e.key==='ArrowRight'?1:-1)));show();
  }
 };
}
