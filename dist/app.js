import {simulate,baseline,sensors,ranked,history,contributions,states,csvOut,pad,STEP} from './core.js';
import {safe,icon,ib,btn,attr,opts,select,dateTime,clock,spark,num} from './ui.js';
import {practiceFile} from './practice.js';
import {drawPlot,valueText} from './plot.js';

const $=s=>document.querySelector(s);
const dialog=$('#dialog'), app=$('#app');
const defaults={warn:40,critical:75,limits:sensors.map(s=>s[5])};
let cfg=read('cfg',defaults), orders=read('orders',[]), ack=read('ack',{}), demo=read('demo',{epoch:Math.floor(Date.now()/STEP)*STEP,step:0,paused:false});
let stored=null,imported=false,db=null,candidate=null,worker=null,sourceError=false;
let line='',selection='',metric=0,period=24,filter='',query='',orderFilter='',panel='',timer,drawer=false,collapsed=read('collapsed',false),alertFilter='active';
const pages={
 overview:['Overview','overview','Fleet overview'],machines:['Machines','cube','Machines'],
 alerts:['Alerts','bell','Alerts'],orders:['Work orders','clipboard','Work orders'],
 analytics:['Analytics','chart','Analytics'],data:['Data & model','database','Data & model'],settings:['Settings','settings','Settings']
};
let page=pages[location.hash.slice(1)]?location.hash.slice(1):'overview';
let fleet=[],all=[],selected,model,source,lines=[],chartResize;
function read(k,f){try{return JSON.parse(localStorage.getItem('sx2-'+k))??f}catch{return f}}
function put(k,v){try{localStorage.setItem('sx2-'+k,JSON.stringify(v));return true}catch{toast('Browser storage is unavailable. Changes will last for this session.');return false}}
function toast(message){clearTimeout(timer);$('#toast').textContent=message;$('#toast').className='visible';timer=setTimeout(()=>$('#toast').className='',3700)}
async function openData(){
 return new Promise((resolve,reject)=>{
  const r=indexedDB.open('sx-data-v2',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('files');
  r.onerror=()=>reject(r.error);
  r.onsuccess=()=>{db=r.result;const item=db.transaction('files').objectStore('files').get('current');item.onsuccess=()=>resolve(item.result);item.onerror=()=>reject(item.error)};
 });
}
function persist(data){
 return new Promise((resolve,reject)=>{
  if(!db)return reject();
  const tx=db.transaction('files','readwrite');
  const store=tx.objectStore('files');
  if(data)store.put(data,'current');else store.delete('current');
  tx.oncomplete=resolve;tx.onerror=tx.onabort=reject;
 });
}
function update(){
 model=imported?stored.model:baseline;
 source=imported?stored.key:'demo';
 all=ranked(imported?stored.fleet:simulate(demo.epoch,demo.step),model,cfg);
 lines=[...new Set(all.map(m=>m.line))].sort();
 if(!lines.includes(line))line='';
 fleet=all.filter(m=>!line||m.line===line);
 selected=fleet.find(m=>m.id===selection)??fleet[0];selection=selected.id;
}
const byId=id=>all.find(m=>m.id===id);
const key=m=>JSON.stringify([source,m.id,m.state]);
function resetResolved(){
 for(const m of all)for(let level=1;level<=2;level++){
  const old=JSON.stringify([source,m.id,level]);
  if(ack[old]&&m.state!==level){delete ack[old];put('ack',ack)}
 }
}
const alerts=()=>fleet.filter(m=>m.state>0&&!ack[key(m)]);
const activeOrders=()=>orders.filter(o=>o.source===source&&fleet.some(m=>m.id===o.machine));
const countText=n=>n+' machine'+(n===1?'':'s');
const status=m=>`<span class="status s${m.state}"><i></i>${states[m.state]}</span>`;
const photo=(m,cls='')=>m.kind>=0?`<img class="product ${cls}" alt="${safe(m.name)} illustration" src="machine-${m.kind}.webp">`:`<span class="product generic ${cls}">${icon('factory',44)}</span>`;
const pct=x=>x>99.5?'&gt;99%':x<.5?'&lt;1%':Math.round(x)+'%';
const caption=m=>safe(m.id)+'<span class="dotsep">·</span>'+safe(m.line);
const risk=m=>`<div class="risk s${m.state}"><div class="progress"><div style="width:${m.risk}%"></div></div><b>${pct(m.risk)}</b></div>`;
function currentData(){
 if(imported)return stored.practice||model.practice?'Synthetic model demo':model.demo?'CSV · Demo model':'CSV · Trained model';
 return demo.paused?'Simulation paused':'Simulation running';
}
function render(){
 update();resetResolved();
 const count=alerts().length;
 document.title='SentinelX · '+pages[page][2];
 const nav=id=>`<a href="#${id}" class="navItem ${page===id?'chosen':''}" title="${pages[id][0]}" ${page===id?'aria-current="page"':''}>${icon(pages[id][1])}<span>${pages[id][0]}</span>${id==='alerts'&&count?' <b>'+count+'</b>':''}</a>`;
 app.className=(collapsed?'compact ':'')+(drawer?'drawer':'');
 app.innerHTML=`<div class="veil" data-do="menu"></div>
 <aside>
 <a class="brand" href="#overview" aria-label="SentinelX overview"><img src="mark.svg" width="36" height="38" alt=""><span>Sentinel<span>X</span></span></a>
 <nav><div class="group">Workspace</div>${['overview','machines','alerts','orders','analytics'].map(nav).join('')}
 <div class="group">System</div>${nav('data')+nav('settings')}</nav>
 <div class="sideBottom">
 <div class="sourceCard"><div class="spread"><button data-do="data" class="sourceLabel"><i class="signal ${!imported&&demo.paused?'paused':''}"></i><span>${imported?'CSV snapshot':'Simulation'}</span></button>
 ${imported?ib('database','Manage data','data'):ib(demo.paused?'play':'pause',demo.paused?'Resume simulation':'Pause simulation','pause')}</div>
 <div class="sourceDesc">${imported?safe(stored.filename):demo.paused?'Paused at '+clock(selected.last[0]):'5 min intervals'}</div></div>
 <button class="user" data-do="profile" aria-label="Workspace information"><span class="avatar">SX</span><span>Operator<small>Local workspace</small></span>${icon('down',15)}</button></div>
 </aside>
 <div class="workspace"><header><div class="row location">
 ${ib('panel','Toggle sidebar','menu','','desktop')+ib('menu','Toggle navigation','menu','','mobile')}<span class="divider"></span>
 <a class="phoneBrand" href="#overview" aria-label="SentinelX"><img width="24" height="26" src="mark.svg" alt="">Sentinel<span>X</span></a><span class="plant">${icon('factory',19)} Plant 01</span><span class="slash">/</span>
 ${select('Production line','line',[['','All lines'],...lines],line,'','topSelect')}
 </div>
 <div class="row headerRight">
 <button class="search" data-do="search" aria-label="Search machines">${icon('search',18)}<span>Search machines...</span><kbd>Ctrl K</kbd></button>
 <span class="divider"></span><button class="ib notification" data-do="alerts" aria-label="Alerts, ${count} unacknowledged">${icon('bell',21)}${count?'<i></i>':''}</button>
 </div></header>
 <main><div class="pageTitle"><div><h1>${pages[page][2]}</h1><div class="subtitle">${pageSubtitle()}</div></div><div class="row actions">${pageActions()}</div></div>
 ${({overview,machines,alerts:alertPage,orders:orderPage,analytics,data:dataPage,settings})[page]()}
 </main></div>`;
 chartResize?.disconnect();
 const plot=$('#plot');
 if(plot){
  chartResize=new ResizeObserver(()=>drawPlot(plot,selected,metric,period,cfg.limits[metric]));chartResize.observe(plot);
 }
}
function pageSubtitle(){
 const latest=Math.max(...fleet.map(m=>m.last[0]));
 const total=countText(fleet.length)+(!line?' across '+lines.length+' line'+(lines.length===1?'':'s'):' on '+safe(line));
 const mode=`<button class="mode" data-do="data" title="Manage data and model"><i class="signal ${!imported&&demo.paused?'paused':''}"></i>${safe(currentData())}</button>`;
 return {
  overview:mode+'<span class="dotsep">·</span>'+'<span>'+total+'</span>',
  machines:'<span>'+total+'</span>'+'<span class="dotsep">·</span>'+mode,
  alerts:alerts().length+' unacknowledged<span class="dotsep">·</span>'+mode,
  orders:'Track planned inspections and maintenance<span class="dotsep">·</span>'+mode,
  analytics:mode+'<span class="dotsep">·</span>Latest reading '+dateTime(latest),
  data:'Manage telemetry and review the 24-hour risk model.',
  settings:'Adjust risk categories and sensor reference lines.'
 }[page];
}
function pageActions(){
 const add=btn('Work order','new','plus','primary'),exp=btn('Export CSV','export','download');
 switch(page){
  case 'overview':case 'orders':return exp+add;
  case 'machines':case 'analytics':case 'alerts':return exp+add;
  case 'data':return btn('CSV template','template','download')+btn('Import CSV','import','upload','primary');
  case 'settings':return btn('Reset defaults','defaults','rotate');
 }
}
function kpis(){
 const hist=history(fleet,model,cfg),last=hist.at(-1);
 return `<div class="kpis">${['Fleet health',...states].map((name,i)=>`<button class="card kpi c${i}" ${attr(i?'status':'analytics',i-1)} title="${i?'View '+name.toLowerCase()+' machines':'Average of 100% minus each machine’s 24-hour risk'}">
 <div class="row"><span class="kicon">${icon(['activity','check','warning','critical'][i],19)}</span><span>${name}</span></div><div class="spread values"><strong>${i?last[i+1]:pct(last[1])}</strong>${spark(hist,i)}</div></button>`).join('')}</div>`;
}
function overview(){
 const m=selected;
 return kpis()+`<div class="focusGrid">
 <section class="card machineCard">
 <div class="spread machineHead"><div class="ell"><button class="assetSelect" data-do="pick" title="Select machine"><span>${safe(m.name)}</span>${icon('down',17)}</button><div class="tiny">${caption(m)}</div></div>${status(m)}</div>
 <button class="hero" data-do="detail" data-val="${safe(m.id)}" aria-label="View details for ${safe(m.name)}">${photo(m)}<span class="enlarge">${icon('expand',15)}</span></button>
 <div class="riskBlock s${m.state}"><div class="spread"><span>24h failure risk ${ib('info','About failure risk','explain')}</span><strong>${pct(m.risk)}</strong></div><div class="progress"><div style="width:${m.risk}%"></div></div></div>
 </section>
 <section class="card trends"><div class="spread"><h2>Sensor trends</h2>${select('Time range','period',[[1,'Last hour'],[6,'Last 6 hours'],[12,'Last 12 hours'],[24,'Last 24 hours']],period,'clock')}</div>
 <div class="tabs sensors">${sensors.map(([k,n,u,p,i],j)=>`<button class="${j===metric?'on':''}" ${attr('metric',j)} aria-pressed="${j===metric}">${icon(i,17)}${n}</button>`).join('')}</div>
 <div class="smallSensors">${select('Chart sensor','smallMetric',sensors.map((s,i)=>[i,s[1]]),metric,sensors[metric][4])}<strong>${valueText(m.last[metric+1],metric)}</strong></div>
 <div id="plot"  tabindex="0" role="img"></div>
 <div class="legend"><span><i></i>${safe(m.id)} · ${valueText(m.last[metric+1],metric)}</span><span><i></i>Threshold · ${valueText(cfg.limits[metric],metric)}</span></div>
 </section></div>
 <section class="card tableCard"><div class="spread tableTitle"><h2>Machine status</h2><div class="row">${select('Status filter','filter',[['','All statuses'],...states.map((s,i)=>[i,s])],filter,'filter')}<button class="link" data-do="all">View all</button></div></div>
 ${table(filtered().slice(0,5))}</section>`;
}
function filtered(){
 return fleet.filter(m=>(filter===''||m.state===Number(filter))&&[m.name,m.id,m.line].join(' ').toLowerCase().includes(query.toLowerCase()));
}
function table(list){
 if(!list.length)return empty('cube','No matching machines','Change the current filter or search term.',btn('Clear filters','clear'));
 return `<div class="scroll"><table><thead><tr><th>Machine</th><th>Line</th><th>Status</th><th>Temperature</th><th>Vibration</th><th>24h <span class="riskWord">failure </span>risk</th><th></th></tr></thead><tbody>
 ${list.map(m=>`<tr ${attr('detail',m.id)}><td><button class="rowAsset">${photo(m)}<span>${safe(m.name)}<small>${safe(m.id)}</small></span></button></td><td>${safe(m.line)}</td><td>${status(m)}</td><td>${valueText(m.last[1],0)}</td><td>${valueText(m.last[2],1)}</td><td>${risk(m)}</td><td>${icon('right',17)}</td></tr>`).join('')}</tbody></table></div>`;
}
function machines(){
 return `<section class="card tableCard"><div class="spread tableTitle filterRow"><label class="searchBox">${icon('search',17)}<input type="search" value="${safe(query)}" id="machineQuery" aria-label="Filter machines" placeholder="Filter by name or ID"></label>${select('Status','filter',[['','All statuses'],...states.map((s,i)=>[i,s])],filter,'filter')}</div><div id="results">${table(filtered())}</div></section>`;
}
function empty(i,title,desc,extra=''){return `<div class="empty">${icon(i,31)}<h3>${title}</h3><p>${desc}</p>${extra}</div>`}
function tabs(key,values,val){return `<div class="tabs subTabs">${values.map(([v,n])=>`<button ${attr(key,v)} class="${v===val?'on':''}">${n}</button>`).join('')}</div>`}
function drivers(m){
 return contributions(m.last,model).map((w,i)=>({w,i})).sort((a,b)=>b.w-a.w);
}
function alertPage(){
 const list=fleet.filter(m=>m.state&&(alertFilter==='active'?!ack[key(m)]:ack[key(m)]));
 return `<section class="card">${tabs('alertFilter',[['active','Active ('+alerts().length+')'],['read','Acknowledged']],alertFilter)}
 ${list.map(m=>{
  const top=drivers(m)[0].i;
  return `<div class="entry"><div class="row">${photo(m,'small')}<div><div class="row wrap"><button class="darkLink" ${attr('detail',m.id)}>${safe(m.name)}</button>${status(m)}</div><p>${caption(m)} · ${dateTime(m.last[0])}</p><p>24h risk <b>${pct(m.risk)}</b> · ${sensors[top][1]} ${valueText(m.last[top+1],top)}</p></div></div>
 <div class="row wrap">${btn(ack[key(m)]?'Reopen':'Acknowledge','ack','','',m.id)+btn('Work order','new','plus','',m.id)}</div></div>`;
 }).join('')||empty('check',alertFilter==='active'?'No active alerts':'No acknowledged alerts','Alerts appear for machines in warning or critical status.')}
 </section>`;
}
const flow=['Open','In progress','Completed'];
function orderPage(){
 const ordersHere=activeOrders().filter(o=>orderFilter===''||o.state===Number(orderFilter));
 return `<section class="card">${tabs('orderFilter',[['','All orders'],...flow.map((f,i)=>[String(i),f])],orderFilter)}
 ${ordersHere.map(o=>`<div class="entry"><div><div class="row wrap"><button class="darkLink" ${attr('order',o.id)}>${safe(o.title)}</button><span class="status s${o.priority}">${['Low','Normal','High'][o.priority]}</span></div><p>${safe(o.id)} · ${safe(byId(o.machine).name)} · Due ${safe(o.due)}${o.owner?' · '+safe(o.owner):''}</p></div><div class="row">${select('Order status '+o.id,'work-'+o.id,flow.map((s,i)=>[i,s]),o.state)}${ib('right','Open work order','order',o.id)}</div></div>`).join('')||empty('clipboard','No work orders here','Create an inspection or follow-up for a machine.',btn('Create work order','new','plus','primary'))}</section>`;
}
function analytics(){
 const rows=(line?[line]:lines).map(l=>{
  const sub=fleet.filter(m=>m.line===l),avg=sub.reduce((a,m)=>a+m.risk,0)/sub.length;
  return `<button class="compare" ${attr('chooseLine',l)}><span>${safe(l)}<small>${countText(sub.length)}</small></span><div class="progress"><div style="width:${100-avg}%"></div></div><b>${pct(100-avg)}</b></button>`;
 });
 return kpis()+`<div class="two"><section class="card pad"><h2>Health by production line</h2><p>Mean health score for the latest reading.</p>${rows.join('')}</section><section class="card pad"><h2>Highest 24h failure risk</h2><p>Select a machine to inspect its sensor readings.</p>${fleet.slice(0,5).map(m=>`<button class="compare s${m.state}" ${attr('detail',m.id)}><span>${safe(m.name)}<small>${safe(m.id)}</small></span><div class="progress"><div style="width:${m.risk}%"></div></div><b>${pct(m.risk)}</b></button>`).join('')}</section></div>
 <section class="card pad"><h2>Fleet health calculation</h2><p>Each machine starts at 100% minus its estimated 24-hour failure risk. Fleet health is the average across the selected machines. The small trend charts show the last 24 hours of available readings.</p>${btn('Review model','data','cpu')}</section>`;
}
function facts(items){return `<dl>${items.map(([name,value])=>`<div><dt>${safe(name)}</dt><dd>${safe(value)}</dd></div>`).join('')}</dl>`}
function validation(m){
 const stat=(a,b)=>b?(100*a/b).toFixed(1)+'%':'—';
 return `<h3>Holdout results</h3><p>Scored on the last 20% of the labelled timeline from ${dateTime(m.split)}. A 24-hour gap separates training and testing. The evaluation cutoff is 50%.</p>
 ${facts([['Test rows',num(m.testN)],['Precision',stat(m.tp,m.tp+m.fp)],['Recall',stat(m.tp,m.tp+m.fn)],['F1 score',stat(2*m.tp,2*m.tp+m.fp+m.fn)],['True positives / false positives',num(m.tp)+' / '+num(m.fp)],['True negatives / missed failures',num(m.tn)+' / '+num(m.fn)]])}`;
}
function dataPage(){
 return `<div class="two"><section class="card pad"><div class="spread"><h2>Telemetry source</h2>${icon('database')}</div>
 <h3 class="row"><i class="signal"></i>${imported?safe(stored.filename):'Simulated factory'}</h3>
 <p>${imported?'This is a snapshot of the latest day per machine. The raw file stays on your device.':'Simulated sensor readings update every five minutes while this page is open. You can also advance one sample at a time.'}</p>
 ${facts([['Machines',num(all.length)],['Production lines',num(lines.length)],['Latest sample',dateTime(Math.max(...all.map(m=>m.last[0])))],...(imported?[['Valid rows read',num(stored.rows)],['Skipped rows',num(stored.skipped)],['Duplicate timestamps',num(stored.duplicates)],['Labelled rows',num(stored.labels)]]:[['Sample interval','5 minutes']])])}
 <div class="row wrap">${imported?btn('Switch to simulation','switch','rotate')+btn('Remove snapshot','remove','','dangerText'):btn(demo.paused?'Resume':'Pause','pause',demo.paused?'play':'pause')+btn('Advance 5 min','step','clock')+btn('Reset simulation','resetDemo','rotate')}</div>
 ${!imported&&stored?`<h3>Saved snapshot</h3><p>${safe(stored.filename)}</p>${btn('Use saved snapshot','switch','database')}`:''}
 <h3>Bring your own readings</h3><p>Import up to 1.5 million CSV rows. Include a timestamp, machine ID and six sensors. Machine type and line are optional.</p>
 <div class="row wrap">${btn('Demo readings','demoCSV','download')}</div>
 <h3>Try model training</h3><p>Run the full import and training process on 12 days of simulated readings with synthetic failure events. You can review the test results before saving.</p>
 <div class="row wrap">${btn('Train on sample','practice','cpu','primary')+btn('Training CSV','practiceCSV','download')}</div></section>
 <section class="card pad"><div class="spread"><h2>24h failure model</h2>${icon('cpu')}</div>
 <h3>${model.demo?'Synthetic baseline':model.practice?'Trained on synthetic events':'Trained on imported data'}</h3>
 <p>${model.demo?'This demonstration model learned from generated examples. Its estimates have not been validated on physical equipment.':model.practice?'The sample contains simulated failures. These metrics only describe this synthetic exercise.':'This browser trained a logistic regression on your labelled data. The holdout checks historical performance, not future reliability.'}</p>
 ${facts([['Estimator','Logistic regression'],['Features','6 sensor readings'],['Training rows',num(model.training)],['Positive examples',num(model.positives)],['Outcome','Failure within 24 hours']])}
 ${!model.demo?validation(model):''}
 <h3>How training works</h3><p>Include <code>failure_within_24h</code> as 0 or 1, or provide <code>failure</code> events with consistent sampling. Events are matched per machine over the following 24 hours. The final day is excluded when deriving targets.</p>
 <p>Training uses a sample of up to 75,000 earlier rows. Only the six current sensor values are inputs. Missing intervals can distort event labels. Review your data before relying on results.</p>
 ${btn('View risk settings','settings','settings')}</section></div>
 <p class="footnote">Files are processed locally. This browser stores one imported snapshot, its model, your settings, alerts and work orders. Clearing site data removes saved changes. This prototype is for analysis only.</p>`;
}
function settings(){
 const field=(n,k,v,more='')=>`<label>${n}<input type="number" required name="${k}" value="${v}" step="any" ${more}></label>`;
 return `<form id="settings" class="card pad"><h2>24h risk levels</h2><p>At or above each cutoff, the corresponding status appears across the app.</p><div class="fields">
 ${field('Warning (%)','warn',cfg.warn,'min="1" max="98"')+field('Critical (%)','critical',cfg.critical,'min="2" max="99"')}</div>
 <h3>Sensor thresholds</h3><p>These reference values appear on charts and machine details. They do not change the model.</p><div class="fields">
 ${sensors.map((s,i)=>field(s[1]+(s[2]?' ('+s[2]+')':''),'limit'+i,cfg.limits[i])).join('')}</div>
 <div class="formError"></div><button class="btn primary">Save changes</button></form>`;
}
function show(title,body,kind='',wide=false){
 panel=kind;dialog.className=wide?'wide':'';
 dialog.innerHTML=`<div class="modalHead spread"><h2>${safe(title)}</h2>${ib('close','Close','close')}</div><div class="modalBody">${body}</div>`;
 dialog.setAttribute('aria-label',title);
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
 dialog.querySelector('[autofocus]')?.focus();
}
function close(){
 if(worker){worker.terminate();worker=null}
 candidate=null;panel='';dialog.close();dialog.innerHTML='';
}
function showDetail(m){
 if(!m)return;
 const pairs=drivers(m).filter(x=>x.w>0).slice(0,2);
 const advice=pairs.length?'The strongest upward contributions come from '+pairs.map(p=>sensors[p.i][1].toLowerCase()).join(' and ')+'.':'No sensor currently raises this estimate above the fitted intercept.';
 const open=activeOrders().filter(o=>o.machine===m.id&&o.state!==2);
 show(m.name,`<div class="detailHeader">${photo(m)}<div><div class="tiny">${caption(m)}</div><div class="row wrap"><strong class="bigRisk">${m.risk.toFixed(1)}%</strong>${status(m)}</div><p>24-hour failure risk</p></div></div>
 <div class="sensorGrid">${sensors.map((s,i)=>`<div><span>${icon(s[4],16)}${s[1]}</span><b class="${m.last[i+1]>=cfg.limits[i]?'hot':''}">${valueText(m.last[i+1],i)}</b></div>`).join('')}</div>
 <div class="tiny">${dateTime(m.last[0])} · ${currentData()} · ${model.demo?'Synthetic baseline':'Fitted model'}</div>
 <h3>What affects this estimate?</h3><p>${advice} Contributions compare each reading with the training mean. They do not establish a fault.</p>
 ${open.length?`<h3>Open work</h3>${open.map(o=>`<p><button class="link" ${attr('order',o.id)}>${safe(o.id)} · ${safe(o.title)}</button></p>`).join('')}`:''}
 <div class="actions end">${btn('View trends','focus','activity','',m.id)}${btn('Work order','new','plus','primary',m.id)}</div>`,'detail',true);
}
function search(pick=false){
 show(pick?'Select machine':'Search machines',`<label class="searchBox">${icon('search',19)}<input id="find" type="search" autocomplete="off" autofocus placeholder="Search by name, line or machine ID" aria-label="Search by name, line or machine ID"></label><div id="matches"></div>`,pick?'pick':'search');
 showMatches('');
}
function showMatches(q){
 const results=(panel==='pick'?fleet:all).filter(m=>(m.name+' '+m.id+' '+m.line).toLowerCase().includes(q.toLowerCase()));
 $('#matches').innerHTML=results.map(m=>`<button class="match" ${attr(panel==='pick'?'focus':'found',m.id)}>${photo(m,'small')}<span>${safe(m.name)}<small>${caption(m)}</small></span>${status(m)}</button>`).join('')||'<p>No matching machines.</p>';
}
function tomorrow(){
 const d=new Date();d.setDate(d.getDate()+1);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
}
function workForm(id,existing){
 const m=byId(existing?.machine||id)||selected;
 show(existing?'Edit '+existing.id:'New work order',`<form id="orderForm">
 <label>Machine<select name="machine" required>${opts(fleet.map(a=>[a.id,a.name+' · '+a.id]),m.id)}</select></label>
 <label>Task<input name="title" maxlength="100" required autofocus value="${safe(existing?.title??'Inspect '+m.name)}"></label>
 <div class="fields"><label>Priority<select name="priority">${opts([[0,'Low'],[1,'Normal'],[2,'High']],existing?.priority??(m.state===2?2:1))}</select></label>
 <label>Due date<input type="date" name="due" required value="${safe(existing?.due??tomorrow())}"></label></div>
 <label>Assigned to<input name="owner" maxlength="70" placeholder="Technician or team (optional)" value="${safe(existing?.owner)}"></label>
 <label>Notes<textarea maxlength="1500" name="notes" rows="3" placeholder="Add inspection details">${safe(existing?.notes)}</textarea></label>
 ${existing?`<input type="hidden" name="id" value="${safe(existing.id)}"><label>Status<select name="state">${opts(flow.map((s,i)=>[i,s]),existing.state)}</select></label>`:''}
 <div class="formError"></div><div class="actions end">${btn('Cancel','close')}<button class="btn primary">${existing?'Save changes':'Create work order'}</button></div></form>`,'order');
}
function fileForm(){
 show('Import telemetry',`<p>Choose a UTF-8 CSV with one reading per row. Data is processed inside this browser. You can review the results before replacing your current snapshot.</p>
 <label class="uploadZone">${icon('upload',26)} Choose CSV file<input type="file" accept=".csv,text/csv" id="file"></label>
 <h3>Required columns</h3><p>Use ISO timestamps, for example <code>2026-12-31 08:00:00</code>. Times without an offset use this device’s time zone.</p>
 <code class="schema">timestamp, machine_id, ${sensors.map(s=>s[0]).join(', ')}</code>
 <p>Use °C, bar, RPM and kW. Vibration uses your dataset’s numeric scale. Add <code>machine_type</code>, <code>line</code> and either <code>failure_within_24h</code> or <code>failure</code> if available.</p>
 <div class="row wrap">${btn('Template','template','download')+btn('Demo readings','demoCSV','download')}</div>`,'file');
}
function startImport(file,practice=file.name==='SentinelX-synthetic-training.csv'){
 show('Reading telemetry',`<p>${safe(file.name)}</p><progress max="100" value="0"></progress><p id="progressLabel">Checking sensor records…</p>${btn('Cancel','close')}`,'loading');
 worker=new Worker('./worker.js',{type:'module'});
 const fail=msg=>{worker?.terminate();worker=null;show('Import failed',`<p>${safe(msg)}</p>${btn('Choose another CSV','import','upload','primary')}`)};
 worker.onerror=()=>fail('Could not process the file. Check that it is a valid CSV.');
 worker.onmessage=({data})=>{
  if(data.error)return fail(data.error);
  if(data.result){worker.terminate();worker=null;candidate=data.result;candidate.practice=practice;candidate.trained.practice=practice;review();return}
  $('progress').value=data.percent;
  if(data.percent>=85)$('#progressLabel').textContent='Checking labels and fitting the model…';
 };
 worker.postMessage({file});
}
function review(){
 const d=candidate,trained=!d.trained.reason;
 const options=[...(trained?[['train','Newly trained model']]:[]),...(stored&&!stored.model.demo?[['reuse','Previously trained model']]:[]),['demo','Synthetic demo model']];
 show('Review import',`<h3>${safe(d.filename)}</h3>${d.practice?'<p>These readings and failures are simulated. The scores below apply only to this sample.</p>':''}${facts([['Valid readings',num(d.rows)],['Machines',d.fleet.length],['Invalid rows skipped',num(d.skipped)],['Duplicates removed',num(d.duplicates)],['Labelled rows',num(d.labels)],['Positive labels',num(d.positives)]])}
 ${d.skipped?`<p class="hot">Check CSV records ${d.firstBad.join(', ')} for missing or invalid fields.</p>`:''}
 ${trained?validation(d.trained):`<p>${safe(d.trained.reason)} The synthetic model produces demonstration scores only.</p>`}
 <label>Model<select id="useModel">${opts(options,options[0][0])}</select></label>
 <p>Saving replaces the previous CSV snapshot in this browser. Up to 10,000 latest readings per machine from its last 24 hours are retained. Use matching sensor scales.</p>
 <div class="actions end">${btn('Cancel','close')+btn('Use snapshot','apply','','primary')}</div>`,'review');
}
async function apply(){
 const d=candidate,mode=$('#useModel').value;
 const next={...d,key:'csv-'+Date.now(),model:mode==='demo'?baseline:mode==='reuse'?stored.model:d.trained};
 delete next.trained;
 if(stored&&stored.filename===next.filename)next.key=stored.key;
 close();stored=next;imported=true;selection='';line='';put('mode','csv');
 go('overview');
 try{await persist(stored);toast('Telemetry snapshot saved in this browser.')}catch{toast('Snapshot active for this session only. Browser storage is unavailable.')}
}
function download(name,rows){
 const blob=new Blob([csvOut(rows)],{type:'text/csv;charset=utf-8;'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='SentinelX-'+name+'.csv';a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),4000);
}
function exportNow(){
 if(page==='orders'){
  const rows=activeOrders().filter(o=>orderFilter===''||o.state===Number(orderFilter));
  if(!rows.length){toast('No work orders to export.');return}
  return download('work-orders',[['id','machine_id','task','priority','assigned_to','due','status','notes'],...rows.map(o=>[o.id,o.machine,o.title,['Low','Normal','High'][o.priority],o.owner,o.due,flow[o.state],o.notes])]);
 }
 const rows=page==='alerts'?fleet.filter(m=>m.state&&(alertFilter==='active'?!ack[key(m)]:ack[key(m)])):page==='machines'?filtered():page==='overview'?fleet.filter(m=>filter===''||m.state===Number(filter)):fleet;
 if(!rows.length){toast('No records match these filters.');return}
 download(page,[['timestamp','machine_id','machine_type','line',...sensors.map(s=>s[0]),'risk_percent_24h','status','acknowledged','data_source','risk_model'],...rows.map(m=>[new Date(m.last[0]).toISOString(),m.id,m.name.replace(/ [0-9]+$/,''),m.line,...m.last.slice(1).map(v=>+v.toFixed(4)),m.risk,states[m.state],!!ack[key(m)],imported?stored.filename:'Simulation',model.demo?'Synthetic baseline':model.practice?'Trained on synthetic events':'Trained on imported data'])]);
}
function sample(full){
 const rows=[['timestamp','machine_id','machine_type','line',...sensors.map(s=>s[0])]];
 const examples=simulate(demo.epoch,demo.step);
 for(const m of full?examples:examples.slice(0,1))for(const row of full?m.rows:m.rows.slice(-2)){
  rows.push([new Date(row[0]).toISOString(),m.id,m.name.replace(/ \d+$/,''),m.line,...row.slice(1).map(v=>+v.toFixed(4))]);
 }
 download(full?'demo-telemetry':'template',rows);
}
function go(next,keep=false){
 close();drawer=false;
 if(!keep){filter='';query='';alertFilter='active';orderFilter=''}
 page=next;if(location.hash!=='#'+page)window.history.pushState(null,'','#'+page);
 render();window.scrollTo(0,0);
}
window.addEventListener('hashchange',()=>go(pages[location.hash.slice(1)]?location.hash.slice(1):'overview'));
function saveDemo(){
 put('demo',demo);render();
}
document.addEventListener('click',async e=>{
 const nav=e.target.closest('a[href^="#"]');
 if(nav){e.preventDefault();go(nav.hash.slice(1));return}
 if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();return}
 const button=e.target.closest('[data-do]');if(!button)return;
 const {do:action,val:v}=button.dataset;
 if(Object.hasOwn(pages,action))return go(action);
 switch(action){
  case 'menu':
   if(matchMedia('(max-width: 900px)').matches)drawer=!drawer;
   else {collapsed=!collapsed;put('collapsed',collapsed)}
   render();break;
  case 'close':close();break;
  case 'pause':demo.paused=!demo.paused;saveDemo();toast(demo.paused?'Simulation paused':'Simulation resumed');break;
  case 'step':demo.step++;saveDemo();toast('Advanced to '+clock(selected.last[0]));break;
  case 'resetDemo':demo={epoch:Math.floor(Date.now()/STEP)*STEP,step:0,paused:false};selection='';saveDemo();toast('Simulation restarted');break;
  case 'profile':show('Local workspace',`<h3>Plant 01 · Operator</h3><p>Each visitor has a separate workspace in their browser. Uploaded telemetry, model results and work orders stay on this device.</p><div class="row wrap">${btn('Settings','settings','settings')+btn('Data & model','data','database')}</div>`);break;
  case 'search':search();break;
  case 'pick':search(true);break;
  case 'found':if(line&&line!==byId(v).line){line='';render()}showDetail(byId(v));break;
  case 'detail':showDetail(byId(v));break;
  case 'focus':selection=v;go('overview');break;
  case 'metric':metric=Number(v);render();break;
  case 'chooseLine':line=v;go('machines');break;
  case 'all':go('machines',true);break;
  case 'status':filter=v;query='';go('machines',true);break;
  case 'clear':filter=query='';render();break;
  case 'alertFilter':alertFilter=v;render();break;
  case 'ack':{
   const k=key(byId(v));ack[k]=!ack[k];put('ack',ack);render();toast(ack[k]?'Alert acknowledged':'Alert reopened');break;
  }
  case 'orderFilter':orderFilter=v;render();break;
  case 'new':workForm(v);break;
  case 'order':workForm('',orders.find(o=>o.id===v));break;
  case 'export':exportNow();break;
  case 'explain':show('24-hour failure risk',`<p>This is an estimate for the 24 hours following the latest reading. It combines six sensor values using logistic regression.</p><p>${model.demo?'The current model was trained on simulated examples. Do not use these scores to make equipment or safety decisions.':'The current model was trained on imported data. Check its holdout performance and review actual equipment before acting.'}</p>${facts([['Healthy','Below '+cfg.warn+'%'],['Warning',cfg.warn+'% to below '+cfg.critical+'%'],['Critical',cfg.critical+'% and above']])}${btn('Data & model','data','database') }`);break;
  case 'defaults':{
   const f=$('#settings');f.elements.warn.value=defaults.warn;f.elements.critical.value=defaults.critical;
   defaults.limits.forEach((v,i)=>f.elements['limit'+i].value=v);toast('Defaults restored in the form. Save to apply.');break;
  }
  case 'import':fileForm();break;
  case 'template':sample(false);break;
  case 'demoCSV':sample(true);break;
  case 'practice':startImport(practiceFile(demo.epoch),true);break;
  case 'practiceCSV':{
   const f=practiceFile(demo.epoch),a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);break;
  }
  case 'apply':await apply();break;
  case 'switch':imported=!imported;put('mode',imported?'csv':'demo');selection=line='';go('overview');break;
  case 'remove':show('Remove saved snapshot?',`<p>This removes the imported telemetry and its model from this browser. Export any work orders you need first. The original file stays on your device.</p><div class="actions end">${btn('Cancel','close')+btn('Remove snapshot','confirmRemove','','danger')}</div>`);break;
  case 'confirmRemove':try{
    await persist(null);stored=null;imported=false;put('mode','demo');selection=line='';go('overview');toast('Snapshot removed');
   }catch{toast('Could not clear browser storage.')}break;
 }
});
dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&drawer&&!dialog.open){drawer=false;render()}
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&!dialog.open){e.preventDefault();search()}
 if(e.key==='Enter'&&e.target.id==='find')$('#matches button')?.click();
});
document.addEventListener('input',e=>{
 if(e.target.id==='machineQuery'){query=e.target.value;$('#results').innerHTML=table(filtered())}
 if(e.target.id==='find')showMatches(e.target.value);
});
document.addEventListener('change',e=>{
 const f=e.target.dataset.field,v=e.target.value;
 if(e.target.id==='file'&&e.target.files[0])return startImport(e.target.files[0]);
 if(e.target.name==='machine'&&panel==='order'){
  const form=e.target.form;
  if(!form.elements.id&&form.elements.title.value.startsWith('Inspect ')){form.elements.title.value='Inspect '+byId(v).name;form.elements.priority.value=byId(v).state===2?2:1}
 }
 if(!f)return;
 if(f==='line'){line=v;selection=filter=query=''}
 if(f==='period')period=Number(v);
 if(f==='smallMetric')metric=Number(v);
 if(f==='filter')filter=v;
 if(f.startsWith('work-')){
  const o=orders.find(o=>o.id===f.slice(5));o.state=Number(v);put('orders',orders);toast('Work order updated');
 }
 render();
});
document.addEventListener('submit',e=>{
 e.preventDefault();const f=e.target,values=Object.fromEntries(new FormData(f)),err=f.querySelector('.formError');
 if(f.id==='settings'){
  if(+values.warn>=+values.critical){err.textContent='The critical cutoff must be higher than the warning cutoff.';return}
  cfg={warn:+values.warn,critical:+values.critical,limits:sensors.map((s,i)=>+values['limit'+i])};
  put('cfg',cfg);render();toast('Settings saved');
 }else if(f.id==='orderForm'){
  if(!values.title.trim()){err.textContent='Enter a task name.';return}
  const order={...values,id:values.id||'WO-'+String(1001+orders.length),state:+values.state||0,priority:+values.priority,source};
  if(values.id)orders[orders.findIndex(o=>o.id===order.id)]=order;
  else orders.unshift(order);
  const saved=put('orders',orders);go('orders');if(saved)toast(order.id+(values.id?' updated':' created'));
 }
});
try{stored=await openData()}catch{sourceError=true}
imported=!!stored&&read('mode','demo')==='csv';
put('demo',demo);
render();
if(sourceError)toast('Browser database unavailable. CSV imports will last for this session.');
setInterval(()=>{
 if(imported||demo.paused||dialog.open||['settings','data'].includes(page)||document.activeElement?.matches('input,select,textarea'))return;
 demo.step++;saveDemo();
},STEP);
