// Run from the copied package with the same tsx loader as compare.mts.
import {Session} from 'node:inspector/promises';
import {setFlagsFromString} from 'node:v8';
import assert from 'node:assert/strict';
for(const flag of ['--no-opt','--no-maglev','--no-sparkplug']) setFlagsFromString(flag);
const session=new Session();
session.connect();
await session.post('Profiler.enable');
await session.post('Profiler.startPreciseCoverage',{callCount:true,detailed:true});
const {nativeSourceArm}=await import(process.cwd()+'/tools/benchmarks/call-counts/nativeSourceArm.mts');
const engine=nativeSourceArm('positions').engine;
const number={type:'number'};
const obj=properties=>({type:'object',properties});
const arr=(items,trim=false)=>({type:'array',items,options:{omitTrailingEmpty:trim}});
const derived=path=>({...number,controls:{derived:path+' + 1'}});
const names=['notifyItems','markRebind','rebindCell','toggleWatch','toggleReader','walkCell','readCell','settleCell','readNext','placeChild','buildOutput','compareAddress','enqueue','markChanged','journalWrite','publishOutput','isTrimmed'];
console.log(['scenario','n',...names,'watch-loop'].join('\t'));
for(const n of [64,256])for(const scenario of ['front-one','front-many','front-shared','middle-one','tail-one','front-deep','local-front','ordinary-edit','trim-edit','trim-unread','long-prefix','load-prefix','hidden','no-watch']){
  const many=['front-many','front-deep','ordinary-edit','trim-edit','long-prefix','load-prefix'].includes(scenario);
  const samePrefix=['long-prefix','load-prefix'].includes(scenario);
  const deep=scenario==='front-deep'||scenario==='local-front';
  const trim=scenario.startsWith('trim');
  const keyed=f=>Object.fromEntries(Array.from({length:n},(_,index)=>['p'+index,f(index)]));
  const extra=scenario==='front-shared'?{d:derived('/r/0/v')}:scenario==='local-front'?{d:derived('../q/0/v')}:{};
  const row=obj(samePrefix?keyed(()=>number):{v:number,...extra,...(deep?{q:arr(obj({v:number}))}:{})});
  const make=x=>samePrefix?keyed(index=>index+x):{v:x,...(deep?{q:[{v:x}]}:{})};
  const read=index=>derived(samePrefix?'/r/0/p'+index:'/r/'+index+(deep?'/q/0/v':trim?'':'/v'));
  const probes=['front-shared','local-front','no-watch'].includes(scenario)?{}:many?keyed(read):{result:read(0)};
  const hiding=scenario==='hidden'||scenario==='no-watch';
  const schema=obj({on:number,r:{...arr(trim?number:row,trim),...(hiding?{controls:{active:'/on === 1'}}:{})},...probes});
  const initial={on:1,r:Array.from({length:samePrefix?1:n},(_,index)=>trim?index:make(index))};
  const load=()=>engine.create(schema,structuredClone(initial));
  let root=load();
  const act=index=>{
    if(scenario==='load-prefix')root=load();
    else if(hiding)root.find('/on').setValue(index%2);
    else if(scenario.endsWith('edit')||scenario==='trim-unread')root.find('/r/'+(n-1)+(trim?'':'/v')).setValue(1000+index);
    else {
      const list=root.find('/r');
      const where=scenario==='middle-one'?n/2:scenario==='tail-one'?n:0;
      if(index%2)list.remove(where);else list.insert(where,make(1000+index));
    }
    return root.outputValue;
  };
  for(let index=0;index<4;index++)act(index);
  await session.post('Profiler.takePreciseCoverage');
  const first=act(4);const second=act(5);
  const {result}=await session.post('Profiler.takePreciseCoverage');
  if(scenario!=='load-prefix')assert.notDeepEqual(first,second);
  const counts=new Map();
  let watchLoop=0;
  for(const {url,functions} of result){
    if(!url.includes('/src/core/engine/processes/calculate/'))continue;
    for(const {functionName,ranges} of functions){
      if(functionName==='toggleWatch')watchLoop+=Math.max(...ranges.map(range=>range.count));
      if(names.includes(functionName))counts.set(functionName,(counts.get(functionName)??0)+ranges[0].count);
    }
  }
  assert(counts.get('journalWrite'));
  if(scenario==='front-many')assert.equal(counts.get('rebindCell'),2*n);
  console.log([scenario,n,...names.map(name=>counts.get(name)??0),watchLoop].join('\t'));
}
session.disconnect();
