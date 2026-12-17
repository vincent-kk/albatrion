// Per-arm endpoint classification. Values contain the full independently observed triples.
import {template,segments,record} from './schema.mjs';
import {isDeepStrictEqual as eq} from 'node:util';
export function classify(scene,i,model,arm,onlyOrder) {
  if(scene.family==='length') return [onlyOrder?'object-key-order':lengthDifference(scene,i,model,arm)];
  if(onlyOrder) return ['object-key-order'];
  if(scene.family==='both-sources' && Object.keys(model.lists).every(p=>p!=='/v') &&
    arm.lists[''].some(([p])=>p==='/v') && arm.lists[''].some(([p])=>p.startsWith('/v/')))
    return ['composed-over-rejected'];
  const {family,id}=scene;
  const sorted=xs=>[...xs].sort(([a],[b])=>a.localeCompare(b));
  if(eq(model.output,arm.output) && eq(Object.keys(model.lists).sort(),Object.keys(arm.lists).sort())
    && Object.keys(model.lists).every(k=>eq(sorted(model.lists[k]),sorted(arm.lists[k]))))
    return ['entry-order'];
  if(eq(model.output,arm.output) && eq(Object.keys(model.lists).sort(),Object.keys(arm.lists).sort()) &&
    Object.keys(model.lists).every(k=>matchesContents(model.lists[k],arm.lists[k],scene.schema))) return ['outermost-kept-value'];
  if(i>0 && ['exit','membership','extent','empty-member'].includes(family)){
    let v=family==='extent'?id:family==='empty-member'?'extend':JSON.parse(id)[0];
    const controls=scene.schema.properties.v.controls;
    if(controls?.inactiveValue!==undefined){
      v=controls.inactiveValue;
      if(!Array.isArray(v)) return ['scalar-exit'];
      if(!v.length) return ['truncate-exit'];
      return [scene.ops[0].value.v?.length ? 'replace-occupied' : 'replace-empty'];
    }
  }
  if(!eq(model.output,arm.output))return ['readmission-output'];
  return ['outermost-kept-value'];
}

// Recognize a pure regrouping before attributing a difference to an earlier array replacement.
function matchesContents(groups,entries,schema) {
  const matched=new Set();
  for(const [path,value] of groups) {
    const exact=entries.find(([p])=>p===path);
    if(exact){
      if(!eq(exact[1],value))return false;
      matched.add(path);
      continue;
    }
    if(!value || typeof value!=='object')return false;
    const rebuilt=Array.isArray(value)?[]:{};
    for(const [p,v] of entries.filter(([p])=>p.startsWith(path+'/'))){
      const parts=p.slice(path.length+1).split('/').map(k=>k.replaceAll('~1','/').replaceAll('~0','~'));
      let b=rebuilt;
      for(const part of parts.slice(0,-1))b=b[part]??={};
      b[parts.at(-1)]=v;
      matched.add(p);
    }
    if(record(value)){
      const node=segments(path).reduce((n,key)=>n?.props.get(key)??n?.item,template([schema]));
      for(const [key,extra] of Object.entries(value))
        if(node && !node.props.has(key)) rebuilt[key]=extra;
    }
    if(!eq(rebuilt,value))return false;
  }
  return matched.size===entries.length;
}


// Follow the two index ranges through subsequent verbs so a mixed endpoint is counted once.
export function baselineDifference(scene,endpoint,prior,current) {
  const v=scene.schema.properties.v;
  if (['extent','membership'].includes(scene.family) && v.controls.unsetOnInactive===true) return 'clear-ends-members';
  if (!['empty-member','exit','membership'].includes(scene.family) || !Array.isArray(v.controls.inactiveValue))
    return 'unexplained';
  const overlap=v.items.controls?.active ? 'overlap-inactive-member' : 'overlap-inactive-child';
  const initial=scene.ops[0].value.v.length;
  const owners=v.controls.inactiveValue.map((_,i)=>i<initial?overlap:'new-inactive-portion');
  for(const op of scene.ops.slice(2,endpoint+1)) {
    if(op.path!=='/v') continue;
    if(op.kind==='insert') owners.splice(op.index,0,'caller');
    else if(op.kind==='remove') owners.splice(op.index,1);
    else if(op.kind==='reset' || !op.kind) owners.length=0;
  }
  function atIndex(a,i) {
    const prefix='/v/'+i;
    const at=p=>p===prefix || p.startsWith(prefix+'/');
    const packet=a.lists[''].find(([p])=>p==='/v');
    return [a.output.v?.[i],packet?.[1]?.[i],a.lists[''].filter(([p])=>at(p)),Object.keys(a.lists).filter(at).sort()];
  }
  const changed=new Set(owners.filter((label,i)=>!eq(atIndex(prior,i),atIndex(current,i))));
  return [...changed].join(' + ')||'unexplained';
}

// Identify which out-of-range field the comparison arms can still display.
function lostField(field,value) {
  if (!field) return;
  const controls=field.controls??{};
  if (controls.active && value!==undefined) return 'past-end-inactive';
  if ('unsetOnInactive' in controls || 'inactiveValue' in controls) return 'past-end-own-setting';
  for (const [k,child] of Object.entries(field.properties??{})) {
    const cause=lostField(child,value?.[k]);
    if (cause) return cause;
  }
  if (Array.isArray(value)) for (const [i,v] of value.entries()) {
    const cause=lostField(field.prefixItems?.[i]??field.items,v);
    if (cause) return cause;
  }
}

function replacementDifference(field,old,value) {
  if (!field) return;
  if (field.type==='array') {
    if (value!==undefined && !Array.isArray(value)) return 'scalar-with-old-members';
    const n=value?.length??0, previous=old?.length??0;
    for(let i=n;i<previous;i++) {
      const cause=lostField(field.prefixItems?.[i]??field.items,old[i]);
      if(cause) return cause;
    }
    if(n>previous) return value.slice(previous).some(record) ? 'new-object-portions' : 'new-scalar-portion';
    for(let i=0;i<Math.min(previous,n);i++) {
      const cause=replacementDifference(field.prefixItems?.[i]??field.items,old[i],value[i]);
      if(cause) return cause;
    }
  } else if(field.type==='object') {
    for(const [k,child] of Object.entries(field.properties??{})) {
      const cause=replacementDifference(child,old?.[k],value?.[k]);
      if(cause) return cause;
    }
  }
}

function lengthDifference(scene,i,d,arm) {
  const schema=scene.schema.properties.v??scene.schema.properties.box;
  if(schema.type==='object') return 'object-list-boundary';
  const replacement=schema.controls.inactiveValue;
  const old=scene.ops[0].value.v;
  const oldLength=old?.length??0;
  if (oldLength===0 && Array.isArray(replacement) && replacement.some((part,i)=>{
    const props=(schema.prefixItems?.[i]??schema.items)?.properties;
    return record(part) && Object.keys(part).some(k=>Object.hasOwn(props?.[k]?.controls??{},'inactiveValue'));
  })) return 'new-field-own-setting';
  const tailCause=replacementDifference(schema,old,replacement);
  const reset=scene.ops.findIndex(op=>op.kind==='reset' && op.path==='/v/0');
  if (reset>=0 && i>=reset && oldLength>0 && Array.isArray(replacement) && replacement.length>0) {
    const scoped=(a,first)=>{
      const arr=a.output.v ?? [];
      const wanted=p=>p==='/v/0'||p.startsWith('/v/0/');
      return [first?arr[0]:arr.slice(1),a.lists[''].filter(([p])=>wanted(p)===first),
        Object.keys(a.lists).filter(p=>wanted(p)===first).sort()];
    };
    if (!eq(scoped(d,true),scoped(arm,true))) {
      if (eq(scoped(d,false),scoped(arm,false))) return 'continued-original';
      return 'continued-original + '+(tailCause??'unexplained');
    }
  }
  return tailCause??'unexplained';
}
