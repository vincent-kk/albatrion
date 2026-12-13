import {Occurrences} from './graph.mjs';
import {check,totals} from '../referenceCohortJudge.mts';
for(const length of [1,2,3]){
 const rings={west:Array.from({length},(_,j)=>j+1),east:Array.from({length},(_,j)=>-(j+4))};
 const resource=(id,ring)=>({$id:id,$ref:'#/$defs/n0',$defs:Object.fromEntries(ring.map((add,j)=>['n'+j,{type:'object',properties:{n:{type:'number'},local:{type:'number',controls:{derived:'../n + ('+add+')'}},kids:{type:'array',items:{$ref:'#/$defs/n'+((j+1)%ring.length)}}}}]))});
 const schema={type:'object',$id:'https://local.invalid/forms/root',properties:Object.fromEntries(Object.keys(rings).map(k=>[k,{$ref:k}])), $defs:Object.fromEntries(Object.entries(rings).map(([k,r])=>[k,resource(k,r)]))};
 const make=(n,d)=>({n,kids:d?[make(n+1,d-1)]:[]});
 const ops=[{kind:'load',value:{west:make(0,4),east:make(9,3)}},{kind:'insert',path:'/west/kids',index:0,value:make(33,2)},{path:'/west/kids/1/kids/0/n',value:27},{kind:'remove',path:'/west/kids',index:0},{kind:'push',path:'/east/kids',value:make(4,2)},{kind:'pop',path:'/east/kids'}];
 const m=new Occurrences(rings);check('resources-'+length,schema,ops,op=>m.step(op));
}
console.log(JSON.stringify(totals()));if(totals().bad)process.exitCode=1;
