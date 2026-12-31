import {simulate,STEP,DAY,sensors} from './core.js';

// A clearly labelled synthetic fixture for trying the exact same ingestion path as a real file.
export function practiceFile(end){
 const days=12,count=days*DAY/STEP,base=end-days*DAY+STEP;
 let seed=91053;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const lines=[['timestamp','machine_id','machine_type','line',...sensors.map(s=>s[0]),'failure'].join(',')];
 for(const [j,m] of simulate(end).entries()){
  const event=480+Math.floor(random()*(count-420));
  const transient=360+Math.floor(random()*(count-380));
  let fluct=0;
  for(let i=0;i<count;i++){
   const t=base+i*STEP;
   const degrade=Math.max(0,1-(event-i)/390)*(i<=event?1:0);
   const transientLoad=Math.max(0,1-Math.abs(i-transient)/84);
   fluct=.83*fluct+.12*(random()-.5);
   const z=.16*Math.sin(i/40+j)+.07*Math.cos(i/8)+fluct+degrade+.55*transientLoad;
   const values=[65+25*z+4*random(),.21+.47*z+.08*random(),5+1.1*z+random(),1410+395*z+155*random(),5+4*z+random(),37+17*z+4*random()];
   lines.push([new Date(t).toISOString(),m.id,m.name.replace(/ \d+$/,''),m.line,...values.map(v=>v.toFixed(3)),+(i===event)].join(','));
  }
 }
 return new File([lines.join('\n')],'SentinelX-synthetic-training.csv',{type:'text/csv'});
}
