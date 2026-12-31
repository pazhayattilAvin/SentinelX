import test from 'node:test';
import assert from 'node:assert/strict';
import {simulate,score,baseline,history,ranked,DAY,STEP,csvOut,sensors,states} from '../dist/core.js';
import {ingest,parseCSV,train} from '../dist/importer.js';
const head=['timestamp','machine_id',...sensors.map(s=>s[0])];
const start=Date.UTC(2026,2,1);
const file=rows=>new File([csvOut(rows)],'test.csv');
const cfg={warn:40,critical:75};
test('20 demo machines on 5 lines and 5 initial alerts',()=>{
 const r=ranked(simulate(start),baseline,cfg);
 assert.equal(r.length,20);assert.equal(new Set(r.map(m=>m.line)).size,5);
 assert.equal(r[0].id,'M-004');assert.equal(r[0].risk,92);assert.equal(r[0].rows.length,289);
 assert.deepEqual(history(r,baseline,cfg).at(-1).slice(2),[15,3,2]);
 assert.deepEqual(simulate(start,1)[0].rows[0],simulate(start)[0].rows[1]);
});
test('sorting, filtering, duplicate rejection, CSV quoting',async()=>{
 const row=[start,'M,"03"',56,.5,7.1,782,6.3,35];
 const f=await ingest(file([head,[start+5000,...row.slice(1)],row,row,[start,'bad','',1,2,3,4,5]]));
 assert.equal(f.fleet[0].id,'M,"03"');assert.equal(f.duplicates,1);assert.equal(f.skipped,1);
 assert.equal(f.fleet[0].rows[0][0],start);assert.ok(f.trained.reason);
 await assert.rejects(ingest(file([['temp'],[8]])),/Missing columns/);
});
test('raw labels use events in the next 24h only, per machine, censor incomplete tails',async()=>{
 const rows=[[...head,'failure']];
 for(let i=0;i<4*24;i++)for(const id of ['A','B'])rows.push([start+3600000*i,id,65,.3,5,1400,6,30,+(i===36&&id==='B')]);
 const d=await parseCSV(file(rows));assert.equal(d.labels,144);assert.equal(d.positives,24);
});
test('holdout and gap with a known learnable data set',async()=>{
 let rows=[[...head,'failure_within_24h']];
 for(let i=0;i<20000;i++)rows.push([start+i*STEP,'A',65+(i%5)*6,.31,5,1000,5,32,+(i%5===4)]);
 const d=await parseCSV(file(rows)),m=train(d);
 assert.equal(m.training,15712);assert.equal(m.testN,4000);assert.equal(m.fp+m.fn,0);
 assert.ok(score([0,89,.31,5,1000,5,32],m)>85);
 assert.ok(score([0,65,.31,5,1000,5,32],m)<5);
});

import {practiceFile} from '../dist/practice.js';
test('training example uses a chronological holdout and never scores event flags as features',async()=>{
 const result=await ingest(practiceFile(start));
 assert.equal(result.rows,69120);assert.equal(result.labels,63360);
 assert.equal(result.fleet.length,20);assert.equal(result.fleet[3].name,'CNC Mill 04');
 const model=result.trained;
 assert.equal(model.weights.length,6);
 assert.equal(model.testN,12680);
 assert.ok(model.training+model.testN<result.labels);
 assert.equal(model.tp+model.fp+model.fn+model.tn,model.testN);
});
