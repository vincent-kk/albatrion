import {check,totals} from '../referenceCohortJudge.mts';
import {DirectDefault} from './defaults-model.mjs';
for(const edge of ['next','child'])for(const mode of ['plain','required','default']){
 const ref={$ref:'#/$defs/N'},schema={type:'object',properties:{on:{type:'boolean'},tree:ref},$defs:{N:{type:'object',...(mode==='required'&&{required:[edge]}),properties:{[edge]:{...ref,...(mode==='default'&&{default:{}})}}}}};
 const tree={[edge]:{[edge]:{}}},ops=[{kind:'load',value:{on:false,tree:{}}},{path:'/on',value:true},{path:'/on',value:false},{path:'/tree',value:tree}];
 const m=new DirectDefault(edge,mode==='default');check('property-'+edge+'-'+mode,schema,ops,op=>m.step(op));
}
console.log(JSON.stringify(totals()));if(totals().bad)process.exitCode=1;
