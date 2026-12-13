// Run against the schema-form workspace. Each arm receives the same schema and its own input.
import {isDeepStrictEqual as equal} from 'node:util';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {oracle} from '../oracle.mjs';
import { requireBaseline } from '../../paths.mjs';
import {oracle as previousOracle} from '../baseline/oracle.mjs';
import { FormErrorCode, isJSONSchemaError } from '../../../../src/errors/index.ts';
import {engines} from './engines.mts';
import {scenes,witnesses,boundaries,reduced,revisions,integerKey,length} from '../scenes.mjs';
import {baselineDifference,classify} from '../classes.mjs';
const containerEntries={array:[0,0,0,0],object:[0,0,0,0]};
const checks=[],evidence=[],failures=[],seen=new Set(),classes={},hist={},diagnostics={};
const summary={scenes:0,endpoints:0,same:0,refScenes:0,productScenes:0,refProductScenes:0,
  differingEndpoints:0,refEndpoints:0,productEndpoints:0,orderOnlyRef:0,orderOnlyProduct:0};
const outputDir=new URL('../../out/',import.meta.url);
const outputPath=process.env.GATES_OUTPUT ?? new URL('scenes-gates.json',outputDir);
const routeCounts=()=>({scenes:0,endpoints:0,differingEndpoints:0});
const admission={served:routeCounts(),refused:Object.create(null),scenes:[]};
const expectedRefusals = {
  'options.terminal': 400,
  'controls.injectTo': 11,
  ref: 4,
};
const serialize=v=>JSON.stringify(v,(_,x)=>typeof x==='function'?String(x):x===undefined?'§undefined':x);
const baselineKey=(family,id,i)=>JSON.stringify([family,id,i]);
const archived=JSON.parse(readFileSync(requireBaseline('GATES_BASELINE_RUN'),'utf8'));
const recorded=new Map(archived.evidence.map(e=>[baselineKey(e.family,e.id,e.i),e.values[0]]));
const baseline={scenes:0,endpoints:0,recorded:0,reconstructed:0,classes:{},changed:[],archiveMismatches:[]};
const lengthRun={scenes:0,endpoints:0,refEndpoints:0,productEndpoints:0,classes:{}};
function valuesAgree(a,b) { return equal(a,b); }
// Expose key order inside entry values without mistaking traversal order of live owners for data.
function keyOrders(lists) {
  function shape(v) {
    if (!v || typeof v!=='object') return null;
    return Object.entries(v).map(([k,item])=>[k,shape(item)]);
  }
  return Object.fromEntries(Object.entries(lists).map(([k,v])=>[k,v.map(([p,x])=>[p,shape(x)])]));
}
for(const scene of [...scenes(),...witnesses(),...boundaries(),...reduced(),...revisions(),...integerKey(),...length()]) {
  const {family,id,ops,schema}=scene;
  if(process.argv[2] && family!==process.argv[2]) continue;
  const key=serialize([schema,ops]); if(seen.has(key)) continue; seen.add(key);
  summary.scenes++; hist[family]=(hist[family]??0)+1;
  let i=0, refDiff=false, productDiff=false, pairDiff=false;
  try {
    const model=scene.referenceOracle ? undefined : oracle(schema);
    let pair;
    try {
      pair=engines(schema,ops[0].value,ops.filter(op=>op.kind==='setHeld').map(op=>op.path));
    } catch (error) {
      if (!isJSONSchemaError(error) || error.code !== FormErrorCode.UnknownJsonSchema ||
          typeof error.details?.refusal !== 'string') throw error;
      const refusal=error.details.refusal;
      admission.refused[refusal]=(admission.refused[refusal]??0)+1;
      admission.scenes.push({family,id,refusal,code:error.code});
      continue;
    }
    admission.scenes.push({family,id});
    admission.served.scenes++;
    const previous=scene.referenceOracle || family==='length'?null:previousOracle(schema);
    if(previous)baseline.scenes++;
    if(family==='length')lengthRun.scenes++;
    for(;i<ops.length;i++) {
      const standalone=model?.(ops[i]), [r,p]=pair.advance(ops[i],scene.copyOperation);
      const d=standalone??r;
      for (const test of scene.expected ?? []) {
        if (test.i!==i) continue;
        if (test.watch !== undefined) {
          const observed = pair.watches(test.watch);
          checks.push({id,i,expected:test.value,observed,pass:observed.every(paths => equal(paths,test.value))});
          continue;
        }
        const observed=test.livePath ? Object.hasOwn(d.lists,test.livePath) : test.path ? d.output[test.path] : d.lists[''];
        const expected=test.livePath ? true : test.path ? test.value : test.listing;
        checks.push({id,i,expected,observed,pass:equal(expected,observed) &&
          (family !== 'reference-sibling' || equal(expected,p.output[test.path]))});
      }
      if(previous) {
        const prior=previous(ops[i]);
        const k=baselineKey(family,id,i);
        baseline.endpoints++;
        if(serialize(d)!==serialize(prior)||!equal(d,prior)) {
          const label=baselineDifference(scene,i,prior,d);
          baseline.classes[label]=(baseline.classes[label]??0)+1;
          baseline.changed.push({family,id,i,label,old:prior,current:d});
        }
        if(recorded.has(k)) {
          baseline.recorded++;
          if(serialize(prior)!==JSON.stringify(recorded.get(k)))baseline.archiveMismatches.push({family,id,i});
        } else {
          // The archive omits a triple only when its three observations agree.
          baseline.reconstructed++;
          if (![r,p].every(arm=>equal(arm,prior)&&equal(keyOrders(arm.lists),keyOrders(prior.lists))))
            baseline.archiveMismatches.push({family,id,i});
        }
      }
      for(const [path,data] of d.lists['']){
        if(!data || typeof data!=='object')continue;
        const counts=containerEntries[Array.isArray(data)?'array':'object'];
        const samePath=[r,p].map(a=>a.lists[''].find(([q])=>q===path));
        counts[0]++;
        if(samePath.every(Boolean)) {
          counts[1]++;
          if(samePath.every(([,v])=>equal(v,data))) {
            counts[2]++;
            if(samePath.every(([,v])=>serialize(v)===serialize(data)))counts[3]++;
          }
        }
      }
      const [dk,rk,pk]=[d,r,p].map(v=>keyOrders(v.lists));
      const obs=[r,p].map((v,j)=>{
        const values=valuesAgree(d,v);
        const order=equal(dk,[rk,pk][j]);
        return {same:values&&order,onlyOrder:values&&!order};
      });
      const [dr,dp]=obs;
      const labels=[r,p].map((v,j)=>obs[j].same?[]:classify(scene,i,d,v,obs[j].onlyOrder));
      for(let j=0;j<2;j++) for(const label of labels[j]){
        classes[label]??=[0,0]; classes[label][j]++;
      }
      if(family==='length') {
        lengthRun.endpoints++;
        if(!dr.same) lengthRun.refEndpoints++;
        if(!dp.same) lengthRun.productEndpoints++;
        for(let j=0;j<2;j++) for(const label of labels[j]) {
          lengthRun.classes[label]??=[0,0]; lengthRun.classes[label][j]++;
        }
      }
      summary.endpoints++; refDiff ||= !dr.same; productDiff ||= !dp.same;
      const endpointDiff=!equal(r,p)||!equal(rk,pk);
      pairDiff ||= endpointDiff;
      admission.served.endpoints++;
      if(endpointDiff) admission.served.differingEndpoints++;
      if(!dr.same) summary.refEndpoints++;
      if(!dp.same) summary.productEndpoints++;
      if(dr.onlyOrder) summary.orderOnlyRef++;
      if(dp.onlyOrder) summary.orderOnlyProduct++;
      if(!dr.same||!dp.same) summary.differingEndpoints++;
      if(!dr.same||!dp.same||['length','kind-proof','mode-proof','revival','both-sources','extent','exit','key-order','array-block','object-presence'].includes(family))
        evidence.push({family,id,i,ops:ops.slice(0,i+1),labels,values:[d,r,p]});
    }
    if(!refDiff&&!productDiff) summary.same++;
    if(refDiff) summary.refScenes++;
    if(productDiff) summary.productScenes++;
    if(pairDiff) summary.refProductScenes++;
    for(const code of pair.reports) diagnostics[code]=(diagnostics[code]??0)+1;
  } catch(e) {
    failures.push({family,id,i,error:String(e)});
  }
}
const result={summary,admission,lengthRun,checks,baseline,containerEntries,classes,hist,diagnostics,failures,evidence};
if (!process.env.GATES_OUTPUT) mkdirSync(outputDir,{recursive:true});
writeFileSync(outputPath,serialize(result)+'\n');
console.log(JSON.stringify({...summary,admission:{served:admission.served,refused:admission.refused},lengthRun,checks:checks.length,failedChecks:checks.filter(c=>!c.pass),baseline:{...baseline,changed:baseline.changed.length,archiveMismatches:baseline.archiveMismatches.length},classes,hist,diagnostics,failures}));
const expectedTotal = Object.values(expectedRefusals).reduce((total, count) => total + count, 0);
if (failures.length || admission.served.scenes !== 2146 || admission.served.endpoints !== 7512 ||
    admission.served.differingEndpoints || summary.differingEndpoints ||
    !Object.entries(expectedRefusals).every(([name,count]) => admission.refused[name] === count) ||
    admission.scenes.length !== 2146 + expectedTotal || checks.some(c=>!c.pass)) process.exitCode=1;
