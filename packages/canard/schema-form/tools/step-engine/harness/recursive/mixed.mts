import {step} from '../../../../src/core/engine/__tests__/step-reference/step.ts';
export function mixed(width) {
 const ref={$ref:'#/$defs/N'};
 return {type:'object',properties:{on:{type:'boolean'},tree:ref},$defs:{N:{type:'object',properties:{
 level:{type:'number',controls:{derived:'../../level >= 1 ? ../../level + 1 : undefined'}},
 next:{...ref,controls:{active:'/on && ../level >= 1'}},
 kids:{type:'array',controls:{derived:'/on && ../level === 66 ? @.wide : undefined'},items:ref}
 }}}};
}
export const operations=w=>[{kind:'load',value:{on:false,tree:{kids:[{level:1}]}},context:{wide:Array.from({length:w},()=>({}))}},{path:'/on',value:true},{path:'/on',value:false}];
if(process.argv[1]?.endsWith('mixed.mts')){
 for(const width of [1,513]){
 let state;for(const op of operations(width)){
 const ls=[];const r=step(mixed(width),state,op,{},0,e=>{if(e.kind==='materialize')ls.push(e.paths.length)});state=r.state;
 const all=[...r.readings].filter(([p,v])=>v.isLive),last=all.slice(-10).map(([p,v])=>[p,v.value]);
 console.log(JSON.stringify({width,ls,live:all.length,root:r.readings.get('').output,init:all.slice(0,14).map(([p,v])=>[p,v.value]),last,errors:r.error?.members.length,err:r.error?.members.filter((_,i,a)=>i===0||i===a.length-1)}));}}
}
