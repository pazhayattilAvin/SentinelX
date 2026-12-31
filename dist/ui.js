const paths={
 overview:'<rect x="3" y="3" width="7" height="7" rx="1.3"/><rect x="14" y="3" width="7" height="7" rx="1.3"/><rect x="3" y="14" width="7" height="7" rx="1.3"/><rect x="14" y="14" width="7" height="7" rx="1.3"/>',
 cube:'<path d="m12 2 9 5v10l-9 5-9-5V7zM3.5 7 12 12l8.5-5M12 12v10M7.5 4.5l9 5"/>',
 bell:'<path d="M5.5 9a6.5 6.5 0 0 1 13 0c0 5.5 2.5 5.9 2.5 8H3c0-2.1 2.5-2.5 2.5-8M10 20.2a2.3 2.3 0 0 0 4 0"/>',
 clipboard:'<rect x="8" y="2" width="8" height="4.5" rx="1.5"/><path d="M8 4H5.5A1.5 1.5 0 0 0 4 5.5V20a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V5.5A1.5 1.5 0 0 0 18.5 4H16M8.5 14l2.3 2.2 4.7-5.1"/>',
 chart:'<path d="M3 3v16a2 2 0 0 0 2 2h16M8 16v-5m5 5V4m5 12V8"/>',
 database:'<ellipse cx="12" cy="5" rx="8.5" ry="3"/><path d="M3.5 5v14c0 4 17 4 17 0V5m-17 7c0 4 17 4 17 0"/>',
 settings:'<path d="M10 2h4l.7 2.6 2 .9 2.3-1.2 2.1 3.4-2 1.9.3 2.4-.3 2.4 2 1.9-2.1 3.4-2.3-1.2-2 .9L14 22h-4l-.7-2.6-2-.9L5 19.7l-2.1-3.4 2-1.9-.3-2.4.3-2.4-2-1.9L5 4.3l2.3 1.2 2-.9Z"/><circle cx="12" cy="12" r="3.2"/>',
 factory:'<path d="M3 21V3h4l1 10 6-4v4l7-4v12H3Zm4-4h1m3 0h1m3 0h1"/>',
 down:'<path d="m6 9 6 6 6-6"/>',right:'<path d="m9 6 6 6-6 6"/>',left:'<path d="m15 6-6 6 6 6"/>',
 search:'<circle cx="10.7" cy="10.7" r="7.4"/><path d="m16 16 5 5"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v4c0 1 .8 2 2 2h12c1.2 0 2-1 2-2v-4"/>',
 upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 15v4c0 1 .8 2 2 2h12c1.2 0 2-1 2-2v-4"/>',
 activity:'<path d="M2 12h5l3-9 4 18 3-9h5"/>',
 check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 2.7 2.8L16 9.4"/>',
 warning:'<path d="M10.3 4.1a2 2 0 0 1 3.4 0l8.2 14a1.9 1.9 0 0 1-1.7 2.9H3.8a1.9 1.9 0 0 1-1.7-2.9zM12 9v4.5m0 3h.01"/>',
 critical:'<path d="M8 2.5h8L21.5 8v8L16 21.5H8L2.5 16V8zM12 7.8v5.4m0 3.2h.01"/>',
 clock:'<circle cx="12" cy="12" r="9.2"/><path d="M12 7v5l3.6 2.3"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7.5 3v4m9-4v4M3 10h18"/>',
 menu:'<path d="M3 5h18M3 12h18M3 19h18"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',
 thermo:'<path d="M14.5 13.3V5a2.5 2.5 0 0 0-5 0v8.3a4.4 4.4 0 1 0 5 0ZM12 16v-6"/><circle cx="12" cy="17" r="1"/>',
 wave:'<path d="M2 10v4m4-8v12m4-15v18m4-14v10m4-12v14m4-9v4"/>',
 gauge:'<path d="M4 18a10 10 0 1 1 16 0H4Zm8-5 4-5"/><circle cx="12" cy="13" r="1"/>',
 rotate:'<path d="M3 11a9 9 0 0 1 16-5l2 2m0-5v5h-5m5 5a9 9 0 0 1-16 5l-2-2m5 0H3v5"/>',
 bolt:'<path d="m13 2-10 12h8l-1 8 11-13h-9z"/>',
 drop:'<path d="M12 2C8.5 8 5 11 5 15a7 7 0 0 0 14 0c0-4-3.5-7-7-13Z"/>',
 pause:'<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/>',
 play:'<path d="M7 4v16l13-8z" fill="currentColor"/>',
 expand:'<path d="M9 4H4v5m11-5h5v5m0 6v5h-5M4 15v5h5"/>',
 panel:'<rect x="2.5" y="4" width="19" height="16" rx="2"/><path d="M9 4v16"/>',
 filter:'<path d="M3 7h3m4 0h11M3 17h11m4 0h3"/><circle cx="8" cy="7" r="2"/><circle cx="16" cy="17" r="2"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 16v-5m0-3h.01"/>',
 cpu:'<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 2v3m6-3v3m-6 14v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3"/><path d="M9 9h6v6H9z"/>'
};
export const icon=(name,size=20)=>'<svg class="ico" aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>';
export const safe=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
export const attr=(action,val='')=>' data-do="'+action+'" data-val="'+safe(val)+'"';
export const btn=(name,action,ico='',cls='',val='')=>'<button type="button" class="btn '+cls+'"'+attr(action,val)+'>'+(ico?icon(ico,17):'')+'<span>'+safe(name)+'</span></button>';
export const ib=(i,label,action,val='',cls='')=>'<button type="button" class="ib '+cls+'"'+attr(action,val)+' title="'+safe(label)+'" aria-label="'+safe(label)+'">'+icon(i,18)+'</button>';
export const opts=(arr,val)=>arr.map(a=>{let [v,n]=Array.isArray(a)?a:[a,a];return '<option value="'+safe(v)+'" '+(String(val)===String(v)?'selected':'')+'>'+safe(n)+'</option>'}).join('');
export const select=(label,field,arr,val,ico='',cls='')=>'<div class="select '+cls+'">'+(ico?icon(ico,16):'')+'<select aria-label="'+safe(label)+'" data-field="'+field+'">'+opts(arr,val)+'</select>'+icon('down',15)+'</div>';
export const dateTime=(d)=>new Date(d).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
export const clock=d=>new Date(d).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',hour12:false});
export const num=n=>Number(n).toLocaleString('en-US');
export function spark(points,index){
 const data=[];
 for(let j=0;j<points.length;j+=8){
  let group=points.slice(j,j+8);
  data.push(group.reduce((a,p)=>a+p[index+1],0)/group.length);
 }
 if(data.length<2)return '';
 const min=Math.min(...data),max=Math.max(...data),id='s'+index;
 const list=data.map((v,i)=>[i*100/(data.length-1),max===min?22:35-30*(v-min)/(max-min)]);
 let d='M'+list[0].join(',');
 for(let i=1;i<list.length;i++){
  let a=list[i-1],b=list[i],x=(a[0]+b[0])/2;
  d+='C'+x+','+a[1]+' '+x+','+b[1]+' '+b.join(',');
 }
 return '<svg class="spark" aria-hidden="true" viewBox="-1 0 102 43" preserveAspectRatio="none"><defs><linearGradient id="'+id+'" x1="0" x2="0" y1="0" y2="1"><stop stop-color="currentColor" stop-opacity=".21"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path d="'+d+'L100,43H0Z" fill="url(#'+id+')"/><path d="'+d+'" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none" vector-effect="non-scaling-stroke"/></svg>';
}
