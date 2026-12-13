import {step} from '../../../../src/core/engine/__tests__/step-reference/step.ts';
import {isDeepStrictEqual as eq} from 'node:util';
import {Tree,demand} from './model.mjs';
const mutant=process.argv.includes('mutant'),cap=mutant?63:64;
import {check,totals} from '../referenceCohortJudge.mts';
function generate(seed){
 let x=seed;return n=>((x=(Math.imul(1664525,x)+1013904223)>>>0)>>>4)%n;
}
for(let seed=1;seed<=12&&!mutant;seed++){
 const rand=generate(seed),c=seed%2?'kids':'list',roots=['a','b'],ref={$ref:'#/$defs/N'},N={type:'object',properties:{n:{type:'number'},twice:{type:'number',controls:{derived:'../n * 2'}},[c]:{type:'array',items:ref}}};
 const make=(d)=>({n:1+rand(80),[c]:d?Array.from({length:1+rand(2)},()=>make(d-1)):[]});
 const mode=seed%3, second=mode===0?{...N,properties:{...N.properties,[c]:{type:'array',items:{type:'number'}}}}:N;
 const schema={type:'object',properties:{a:ref,b:ref},$defs:{N:second}};
 const depth=mode===0?0:2;
 const operations=[{kind:'load',value:{a:make(depth),b:make(depth)}},{path:'/a/n',value:rand(24)},{path:'/b',value:make(depth)},{path:'/a',value:make(0)},{path:'/a',value:make(depth)}];
 if(depth)operations.push({path:'/a/'+c+'/0',value:make(1)},{path:'/a/'+c+'/0/n',value:rand(40)});
 const model=new Tree(roots,c);check('tree-'+seed,schema,operations,op=>model.step(op));
}
for(const keys of [['next'],['z','a']])for(const shared of [false,true]){
 if(mutant&&(keys.length>1||shared))continue;
 if(process.argv.includes('unary')&&keys.length>1)continue;
 const ref={$ref:'#/$defs/N'},active='/on',N={type:'object',properties:Object.fromEntries(keys.map(k=>[k,shared?ref:{...ref,controls:{active}}])),...(shared&&{controls:{fields:[{targets:keys,controls:{active}}]}})};
 const schema={type:'object',properties:{on:{type:'boolean'},tree:ref},$defs:{N}};
 const ops=[{kind:'load',value:{on:false,tree:{}}},{path:'/on',value:true},{path:'/on',value:false}];
 check('demand-'+keys.length+'-'+shared,schema,ops,(op,i)=>demand(keys,shared,i===1,{},cap));
}
console.log(JSON.stringify({...totals(),mutant}));if(totals().bad)process.exitCode=1;
