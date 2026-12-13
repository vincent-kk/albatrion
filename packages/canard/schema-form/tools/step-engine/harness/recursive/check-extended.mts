import {check,totals} from '../referenceCohortJudge.mts';
import {mixed,operations} from './mixed.mts';
import {LevelTree,mixedView} from './extend.mjs';
for(const w of [1,512,513])check('mixed-'+w,mixed(w),operations(w),(op,i)=>mixedView(w,i===1));
for(const keys of [['next'],['a','b'],['b','a','c']]){
 const ref={$ref:'#/$defs/N'},schema={type:'object',properties:{limit:{type:'number'},z:{type:'number'},level:{type:'number'},tree:ref},$defs:{N:{type:'object',properties:{level:{type:'number',controls:{derived:'../../level + 1'}},...Object.fromEntries(keys.map(k=>[k,{...ref,controls:{active:'../level < /limit'}}]))}}}};
 const run=new LevelTree();
 check('level-'+keys.length,schema,[{kind:'load',value:{limit:3,z:0,level:-1}},{path:'/limit',value:4},{path:'/z',value:1},{path:'/limit',value:2},{path:'/limit',value:4},{path:'/limit',value:5}],op=>run.step(keys,op));
}
console.log(JSON.stringify(totals()));if(totals().bad)process.exitCode=1;
