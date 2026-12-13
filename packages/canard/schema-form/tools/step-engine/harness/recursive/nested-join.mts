import {step} from '../../../../src/core/engine/__tests__/step-reference/step.ts';
export const makeNestedJoin=w=>{
 const ref={$ref:'#/$defs/N'};
 const schema={type:'object',properties:{width:{type:'number'},tree:ref},$defs:{N:{type:'object',properties:{
 signal:{type:'number',controls:{injectTo:(v)=>v===2?{'/width':w}:v===1?{'../mark':1}:undefined}},
 mark:{type:'number'},
 kids:{type:'array',controls:{derived:'../signal === 2 && /width > 0 ? @.wide : undefined'},items:ref}
 }}}};
 const ops=[{kind:'load',context:{wide:Array.from({length:w},()=>({}))},value:{width:0,tree:{kids:[{signal:0},{signal:0}]}}},{path:'/tree/kids',value:[{signal:1},{signal:2}]},{path:'/tree/kids',value:[{signal:0},{signal:0}]}];
 return {schema,ops};
};
if(process.argv[1]?.endsWith('nested-join.mts'))for(const w of process.argv.slice(2).map(Number)){
 let state;const {schema,ops}=makeNestedJoin(w);for(const [i,op] of ops.entries()){
 let calls=[],mat=[];const r=step(schema,state,op,{},0,e=>{if(e.kind==='materialize')mat.push(e.paths);if(e.kind==='inject')calls.push(e.calls.map(c=>c.path))});state=r.state;
 console.log(JSON.stringify({w,i,calls:calls.map(x=>[x.length,x.slice(0,3)]),mat:mat.map(x=>[x.length,x.slice(0,2)]),members:r.error?.members.length,error:r.error?.members[0],live:[...r.readings.values()].filter(v=>v.isLive).length,value:r.readings.get('').output}));
 }}
