import {Session} from 'node:inspector/promises';
import {setFlagsFromString} from 'node:v8';
for(const flag of ['--no-opt','--no-maglev','--no-sparkplug'])setFlagsFromString(flag);
const session=new Session();session.connect();
await session.post('Profiler.enable');
await session.post('Profiler.startPreciseCoverage',{callCount:true,detailed:true});
const {nativeSourceArm}=await import(process.cwd()+'/tools/benchmarks/call-counts/nativeSourceArm.mts');
const engine=nativeSourceArm('positions').engine;
for(const depth of [2,4,6,8,10,12]){
 const num={type:'number'};
 let schema:any={type:'object',properties:{v:num}},value:any={v:5};
 for(let index=0;index<depth;index++){
   schema={type:'object',properties:{},allOf:[{controls:{active:'/on === 1'},properties:{p:schema}},{controls:{active:'/on === 0'},properties:{p:num}}]};
   value={p:value};
 }
 const test={type:'object',properties:{on:num,r:{type:'array',items:schema},d:{...num,controls:{derived:'/r/0'+'/p'.repeat(depth)+'/v + 1'}}}};
 await session.post('Profiler.takePreciseCoverage');
 const root=engine.create(test,{on:1,r:[value]});
 const {result}=await session.post('Profiler.takePreciseCoverage');
 const calls=result.filter(file=>file.url.endsWith('/markTrimmedPositions.ts')).flatMap(file=>file.functions.filter(entry=>entry.functionName==='listBelow').map(entry=>entry.ranges[0].count));
 if(!calls[0])throw Error('missing instrumentation');
 console.log(depth,JSON.stringify(test).length,calls,root.outputValue.d);
}
session.disconnect();
