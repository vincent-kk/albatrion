import {makeNestedJoin} from './nested-join.mts';
import {joinedFamily} from './join-model.mjs';
import {check,totals} from '../referenceCohortJudge.mts';
for(const w of [2,511,512,513]){
 const {schema,ops}=makeNestedJoin(w);check('joined-'+w,schema,ops,(_,i)=>joinedFamily(w,i));
}
console.log(JSON.stringify(totals()));if(totals().bad)process.exitCode=1;
