import { createRecursiveForm } from '../../../../../../tools/model-scenes/recursive-forms.mjs';import { createDice } from '../../../../../../tools/model-scenes/dice.mjs';import { writeFileSync } from 'node:fs';
const [,,out,from,to,mode]=process.argv;const forms=[];
for(let seed=+from;seed<+to;seed++){const f=createRecursiveForm(seed);const {chance,pick,count}=createDice(seed*7919+5);const node=f.schema.$defs.node;const number={type:'number'};
const outer=['/memo === 1','/memo !== 1'];const own=['../v === 1','../v !== 1'];
let changed=false;
if(chance(0.7)){node.properties.h={...number,...(chance(0.4)&&{default:pick([1,3])}),controls:{active:pick([...own,...outer])}};changed=true}
if(chance(0.6)||!changed){node.allOf=[{controls:{active:pick(['./v === 1','./v !== 1','/memo === 1'])},properties:{u:{...number,...(chance(0.4)&&{default:7})}}}];changed=true}
if(node.properties.h&&chance(0.35)&&mode!=='shallow'){const nx=node.properties.next;const c=pick(['../h === 1','../h !== 1','../v !== 2']);node.properties.next=nx.type==='array'?{...nx,controls:{active:c}}:{...nx,controls:{active:c}}}
const fill=(x)=>{if(Array.isArray(x))return x.forEach(fill);if(x&&typeof x==='object'){if('v' in x||'next' in x){if(chance(0.5))x.h=pick([1,2]);if(chance(0.4))x.u=pick([1,2]);if('v' in x&&chance(0.5))x.v=1}Object.values(x).forEach(fill)}};fill(f.initial);f.steps.forEach(fill);
f.steps=f.steps.map(s=>s.set&&s.set[0]==='memo'&&chance(0.6)?{set:['memo',1]}:s);
if(mode==='inject')f.inject={'#/properties/memo':[{when:1,write:pick([{'/rows':{give:f.schema.properties.rows.type==='array'?[{v:1,h:2,u:3},{v:2}]:{v:1,h:2,u:3}}},{'/e':5},...(f.schema.properties.rows.type==='array'?[{'/rows/0/v':1},{'/rows/0/h':5}]:[{'/rows/v':1},{'/rows/h':5}])])}]};
forms.push({name:'rec-'+(mode??'gate')+'/'+seed,...f})}
writeFileSync(out,forms.map(f=>JSON.stringify(f)).join('\n')+'\n');