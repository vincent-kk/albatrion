import { packageRoot } from '../paths.mjs';
import { fileURLToPath as localPath } from 'node:url';
import {readFileSync} from 'node:fs';
import { requireBaseline } from '../paths.mjs';
const routeBaseline = requireBaseline('GATES_ROUTE_BASELINE');
const H=localPath(new URL('..', import.meta.url));
const {blueprint}=await import(packageRoot+'/src/core/engine/processes/compile/index.ts');
const {buildGraphInput}=await import(packageRoot+'/src/core/engine/processes/calculate/processes/prepare/utils/buildGraphInput.ts');
const gen=await import(H+'/judge/scenes.mjs');
const actual=JSON.parse(readFileSync(process.argv[2] ?? (H + '/out/scenes-gates.json'),'utf8'));
const routes=actual.admission.scenes;
const baseRoutes=new Map(JSON.parse(readFileSync(routeBaseline,'utf8')).routes.scenes.map(r=>[r.family+'|'+r.id,r.feature]));
const stages={plain:0,T3:1,objects:2,arrays:3,oneOf:4,allOf:4,if:5};
const boundary=Number(process.argv[3]??0);
const misses=[], wrongRefusals=[];
const referenceRefusals = new Set(['G2-d', 'G2-e', 'G2-f', 'G2-g']);
const expected=new Map();
const seen=new Set(), templates=new Map(), counts={}, routeMap=new Map(routes.map(r=>[r.family+'|'+r.id,r]));
const enc=x=>JSON.stringify(x,(_,v)=>typeof v==='function'?String(v):v===undefined?'§undefined':v);
for(const name of ['scenes','witnesses','boundaries','reduced','revisions','integerKey','length'])for(const s of gen[name]()){
 const k=enc([s.schema,s.ops]);if(seen.has(k))continue;seen.add(k);
 const schemaKey=enc(s.schema); let t=templates.get(schemaKey);
 if(!t){
 const f=buildGraphInput(blueprint(s.schema));const edges=[];
 function walk(e,p){const path=p+'/'+e.name;edges.push([path,e.shape.kinds,e.contributions.map(c=>({ctx:c.declarationContext,role:c.role,k:c.kinds?.names,a:c.admissionOnly,g:c.gates.map(g=>[g.schemaPath,g.negated,Object.keys(g.condition)]),term:c.strategy,inj:!!c.injectTo,def:!!c.default}))]);const l=e.layout();for(const ch of [...l.properties,...l.prefix.flat(),...(l.items??[])])walk(ch,path);}
 walk(f.root,''); t={sample:[s.family,s.id],edges}; templates.set(schemaKey,t);
 }
 const e=t.edges.flatMap(e=>e[2]); const term=e.some(c=>c.term==='terminal'), inj=e.some(c=>c.inj);
 const input=s.schema;const str=enc(input);
 const props=Object.values(input.properties??{});
 const siblingT3=props.some(f=>f.items?.type==='object' && f.controls?.active && Array.isArray(f.controls?.inactiveValue) && Object.values(f.items.properties??{}).some(child=>String(child.controls?.active).includes('../')));
 const scalarShared=props.every(f=>!f.items && !f.properties && (!f.controls || Object.keys(f.controls).every(k=>k==='active'))) && props.filter(f=>f.controls?.active).length>=2 && new Set(props.filter(f=>f.controls?.active).map(f=>f.controls.active)).size===1;const group=term?'term':inj?'inject':str.includes('"if":')?'if':str.includes('"oneOf":')?'oneOf':str.includes('"allOf":')?'allOf':!e.some(c=>c.g.length)?'plain':siblingT3?'T3':str.includes('"items":')?'arrays':'objects';
 const refusal = s.family === 'reference-sibling' && referenceRefusals.has(s.id) ? 'contract:ref' : undefined;
 const add=(key)=>{const a=counts[key]??=[0,0];a[0]++;a[1]+=s.ops.length;};add(refusal ?? group);add((refusal ?? group)+' '+s.family);
 if(group==='objects' && scalarShared)add('scalar-shared');
 const key=s.family+'|'+s.id;const r=routeMap.get(key);
 if(expected.has(key))throw Error('duplicate scene identity');
 const core=refusal === undefined && Object.hasOwn(stages,group) && stages[group]<=boundary;
 expected.set(key,core);
 if(core!==(r !== undefined && r.refusal === undefined))misses.push(key);
 if(!core){
 const names=new Set([baseRoutes.get(key)]);
 if (refusal !== undefined) names.add(refusal);
 if(group==='term')names.add('contract:options.terminal');
 if(group==='inject')names.add('contract:controls.injectTo');
 if(group==='inject' && s.family==='length')names.add('contract:containerDefault');
 if(boundary===5 && (group==='term'||group==='inject'))names.delete('contract:gate');
 if(boundary>0 && ['allOf','oneOf','if'].includes(group)){
   names.add('contract:gate');
   if(e.some(c=>c.role!=='declaration'))names.add('contract:overlay');
   if(t.edges.some((edge,i,edges)=>edges.some((other,j)=>i!==j && edge[0]===other[0])))names.add('contract:severalBindings');
 }
 if(r?.code!=='JSON_SCHEMA_ERROR.UNKNOWN_JSON_SCHEMA'||!names.has('contract:'+r.refusal))wrongRefusals.push(key);
 }
 if(!routeMap.has(s.family+'|'+s.id))throw Error('identity');
}
console.log(counts);
for(const {sample,edges} of templates.values())if(['types','unshown','twins','else-supplied','kind-proof'].includes(sample[0]))console.log(sample,JSON.stringify(edges.filter(e=>e[0].endsWith('/v'))));


const totals=Object.entries(stages).filter(([,i])=>i<=boundary).reduce(([n,e],[g])=>[n+(counts[g]?.[0]??0),e+(counts[g]?.[1]??0)],[0,0]);
console.log({boundary,totals,routeMisses:misses.length,firstMiss:misses[0],wrongRefusals:wrongRefusals.length});
if(misses.length || wrongRefusals.length || routes.length!==expected.size || actual.admission.served.scenes!==totals[0] || actual.admission.served.endpoints!==totals[1] || actual.summary.endpoints!==totals[1] || actual.failures.length || actual.checks.some(c=>!c.pass) || actual.summary.refEndpoints || actual.admission.served.differingEndpoints)process.exitCode=1;
