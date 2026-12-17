import {check,totals} from '../referenceCohortJudge.mts';
import {IncrementalTree} from './incremental.mjs';
for(const keys of [['next'],['a','b'],['b','a','c']]){
 const ref={$ref:'#/$defs/N'},schema={type:'object',properties:{limit:{type:'number'},z:{type:'number'},level:{type:'number'},tree:ref},$defs:{N:{type:'object',properties:{level:{type:'number',controls:{derived:'../../level + 1'}},...Object.fromEntries(keys.map(k=>[k,{...ref,controls:{active:'../level < /limit'}}]))}}}};
 const run=new IncrementalTree();
 check('level-'+keys.length,schema,[{kind:'load',value:{limit:3,z:0,level:-1}},{path:'/limit',value:4},{path:'/z',value:1},{path:'/limit',value:2},{path:'/limit',value:4},{path:'/limit',value:5},...(keys.length===1?[{path:'/limit',value:73},{path:'/z',value:2},{path:'/limit',value:2},{path:'/limit',value:5}]:[])],op=>run.step(keys,op));
}
console.log(JSON.stringify(totals()));if(totals().bad)process.exitCode=1;
