// A request spends the budget of its creator. Lineages carry one sparse coordinate per authored rule.
function compareAddress(a,b) {
  for(let i=0;i<Math.min(a.length,b.length);i++){
    if(a[i]===b[i])continue;
    if(typeof a[i]!==typeof b[i])return typeof a[i]==='number'?-1:1;
    return a[i]<b[i]?-1:1;
  }
  return a.length-b.length;
}
const tokens=p=>p.split('/').slice(1);
const compareOrigin=(a,b)=>compareAddress(a.address,b.address)||a.layer-b.layer;
export function join(...inputs) {
  const out=new Map();
  for(const input of inputs)for(const [d,c] of input){
    const prev=out.get(d);
    out.set(d,{k:Math.max(prev?.k??0,c.k),origin:!prev||compareOrigin(c.origin,prev.origin)<0?c.origin:prev.origin});
  }
  return out;
}
export function admit(requests,own,volumes,cap=64,layer=0) {
  const batch=new Map();
  const plan=requests.map(r=>{
    const instance=r.instance??r.owner,key=JSON.stringify([instance,r.d]);
    const chargeBefore=own.has(key)?new Map([[r.d,own.get(key)]]):new Map();
    const inherited=join(r.lineage,r.stepLineage??[],chargeBefore);
    const prior=inherited.get(r.d);
    const origin=prior?.origin??{instance,path:r.owner,address:r.ownerAddress??tokens(r.owner),layer};
    const charge={k:(prior?.k??0)+1,origin};
    const group=JSON.stringify([origin.instance,r.d]);
    batch.set(group,(batch.get(group)??volumes.get(group)??0)+1);
    return {...r,key,group,charge,inherited};
  });
  const members=plan.filter(r=>r.charge.k>cap||batch.get(r.group)>512)
    .sort((a,b)=>a.order-b.order||compareAddress(a.address??tokens(a.path),b.address??tokens(b.path)))
    .map(r=>({path:r.path,owner:r.owner,schemaPath:r.d,...(batch.get(r.group)>512&&{origin:r.charge.origin.path})}));
  if(members.length)return {members};
  for(const r of plan){
    const next=join(r.inherited,new Map([[r.d,r.charge]]));
    if(!own.has(r.key)||own.get(r.key).k<r.charge.k)own.set(r.key,r.charge);
    r.next=next;
  }
  for(const [g,t] of batch)volumes.set(g,t);
  return {plan};
}
// Enumerate only newly exposed occurrences; a repeated edge has a live candidate shell.
export function demand(keys,shared,on,input,cap=64,enabled=true) {
  const layers=[], values=new Map([['',{on}],['/on',on],['/tree',{}]]);
  const own=new Map(),volume=new Map();
  let requests=[];
  function expand(owner,seen,lineage,portion) {
    if(!on) return;
    for(const [i,name] of keys.entries()) {
      const path=owner+'/'+name;
      values.set(path,{});
      const nextSeen=new Set(seen).add(name);
      if(!seen.has(name)||portion?.[name]!==undefined) expand(path,nextSeen,lineage,portion?.[name]);
      else if(enabled) requests.push({owner,path,lineage,seen:nextSeen,order:shared?0:i,d:shared?'#/$defs/N/controls/fields/0/controls/active':'#/$defs/N/properties/'+name+'/controls/active'});
    }
  }
  expand('/tree',new Set(),new Map(),input);
  while(requests.length) {
    const batch=requests;requests=[];
    const {members,plan}=admit(batch,own,volume,cap);
    if(members) return {values,layers,error:{kind:'materialize',members}};
    layers.push(plan.map(r=>r.path).sort());
    for(const r of plan) expand(r.path,r.seen,r.next,undefined);
  }
  return {values,layers,error:null};
}
// For generated array trees, source and rendered children share the same membership.
// Mutate the changed source/occurrence subtree, update ancestors, keep all sibling records.
export class Tree {
  values=new Map(); dependencies=new Map(); layers=[];
  constructor(roots,children='kids') {this.roots=roots;this.children=children;}
  install(p,data) {
    const before=this.values.get(p);
    if(before) {
      const stack=[p];
      while(stack.length) {
        const q=stack.pop(); stack.push(...(this.dependencies.get(q)??[]));
        this.values.delete(q);this.dependencies.delete(q);
      }
    }
    const c=this.children,s=data.n,items=data[c],copy={n:s,twice:s*2};
    this.values.set(p,copy);
    this.values.set(p+'/n',s);this.values.set(p+'/twice',2*s);
    this.dependencies.set(p,[p+'/n',p+'/twice',p+'/'+c]);
    this.dependencies.set(p+'/'+c,items.map((_,i)=>p+'/'+c+'/'+i));
    const children=items.map((item,i)=>this.install(p+'/'+c+'/'+i,item));
    this.values.set(p+'/'+c,children);
    if(children.length)copy[c]=children;
    return copy;
  }
  step(op) {
    const c=this.children;
    if(op.kind==='load') {
      for(const r of this.roots)this.install('/'+r,op.value[r]);
    } else {
      const p=op.path;
      if(p.endsWith('/n')){
        const node=p.slice(0,-2);
        this.values.set(p,op.value);this.values.set(node+'/twice',op.value*2);
        Object.assign(this.values.get(node),{n:op.value,twice:op.value*2});
      } else {
        const copy=this.install(p,op.value), edge=p.lastIndexOf('/');
        if(edge>0)this.values.get(p.slice(0,edge))[Number(p.slice(edge+1))]=copy;
      }
    }
    this.values.set('',Object.fromEntries(this.roots.map(r=>[r,this.values.get('/'+r)])));
    return {values:this.values,layers:[],error:null};
  }
}
