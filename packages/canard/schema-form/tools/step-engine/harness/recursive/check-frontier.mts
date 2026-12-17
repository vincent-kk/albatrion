import {check,totals} from '../referenceCohortJudge.mts';
import {demand} from './model.mjs';
for(const width of [1,2])for(const shared of [true,false]){
 const keys=width===1?['next']:['right','left'],ref={$ref:'#/$defs/N'},props=Object.fromEntries(keys.map(k=>[k,shared?ref:{...ref,controls:{active:true}}]));
 const schema={type:'object',properties:{on:{type:'boolean'},tree:ref},$defs:{N:{type:'object',properties:props,...(shared&&{controls:{fields:[{targets:keys,controls:{active:true}}]}})}}};
 let v={};if(width===1)for(let i=0;i<5;i++)v={next:v};
 check('constant-'+width+'-'+shared,schema,[{kind:'load',value:{on:true,tree:v}}],()=>demand(keys,shared,true,v));
}
for(const depth of [0,3,6]){
 const keys=['next'],ref={$ref:'#/$defs/N'},schema={type:'object',properties:{on:{type:'boolean'},z:{type:'number'},tree:ref},$defs:{N:{type:'object',properties:{next:{...ref,controls:{active:'/on'}}}}}};
 let portion={},on=false,z=0;for(let i=0;i<depth;i++)portion={next:portion};
 const ops=[{kind:'load',value:{on:false,z,tree:portion}},{path:'/on',value:true},{path:'/z',value:1},{path:'/on',value:false},{path:'/tree',value:{}},{path:'/on',value:true},{path:'/on',value:false}];
 check('refusal-'+depth,schema,ops,op=>{
   if(op.path==='/tree')portion=on?op.value:{...portion,...op.value};if(op.path==='/on')on=op.value;if(op.path==='/z')z=op.value;
   const m=demand(keys,false,on,portion);m.values.get('').z=z;m.values.set('/z',z);return m;
 });
}
console.log(JSON.stringify(totals()));if(totals().bad)process.exitCode=1;
