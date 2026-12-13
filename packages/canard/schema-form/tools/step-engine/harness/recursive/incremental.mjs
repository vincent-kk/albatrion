import {admit} from './model.mjs';
// Positive 'level < limit' gates form an interval: all changed child gates lie between the old
// and new cut. Retained expansions survive a hide. A failed trial is undone before the next call.
export class IncrementalTree {
  root={p:'/tree',seen:new Set(),value:{level:0},level:0};
  expanded=new Set(['/tree']);levels=[[this.root]];limit=0;input=0;z=0;undo=[];
  values=new Map([['/tree',this.root.value],['/tree/level',0],['/level',-1],['/z',0]]);
  step(keys,op){
    for(const restore of this.undo.reverse())restore();
    this.undo=[];this.affected=0;
    if(op.kind==='load')this.input=op.value.limit;
    if(op.path==='/limit')this.input=op.value;
    if(op.path==='/z')this.z=op.value;
    const target=this.input,layers=[],lineages=new Map(),own=new Map(),volumes=new Map();
    let pending=[],error=null;
    const shell=(parent,key)=>{
      const level=parent.level+1,p=parent.p+'/'+key;
      const child={p,key,level,parent,seen:new Set(parent.seen).add(key),value:{}};
      this.values.set(p,child.value);this.affected++;
      this.undo.push(()=>this.values.delete(p));
      if(this.expanded.has(p)||!parent.seen.has(key))open(child,lineages.get(parent)??new Map());
      else pending.push({path:p,owner:parent.p,lineage:lineages.get(parent)??new Map(),
        order:keys.indexOf(key),d:'#/$defs/N/properties/'+key+'/controls/active',child});
    };
    const open=(node,lineage)=>{
      const {p,key,level,parent}=node;
      if(!this.expanded.has(p)){
        this.expanded.add(p);this.undo.push(()=>this.expanded.delete(p));
      }
      this.values.set(p+'/level',level);node.value.level=level;parent.value[key]=node.value;
      (this.levels[level]??=[]).push(node);lineages.set(node,lineage);
      this.undo.push(()=>{this.values.delete(p+'/level');delete parent.value[key];this.levels[level].pop()});
      if(level<target)for(const k of keys)shell(node,k);
    };
    for(let d=this.limit;d>target;d--){
      for(const node of this.levels[d]){
        delete node.parent.value[node.key];this.values.delete(node.p);this.values.delete(node.p+'/level');this.affected++;
      }
      this.levels[d]=[];
    }
    if(target>this.limit)for(const node of this.levels[this.limit])for(const k of keys)shell(node,k);
    while(pending.length){
      const batch=pending;pending=[];
      const result=admit(batch,own,volumes,64,layers.length);
      if(result.members){error={kind:'materialize',members:result.members};break;}
      layers.push(batch.map(r=>r.path).sort());
      for(const r of result.plan)open(r.child,r.next);
    }
    if(!error){this.limit=target;this.undo=[];}
    this.values.set('/limit',target);this.values.set('/z',this.z);
    this.values.set('',{level:-1,z:this.z,limit:target,tree:this.root.value});
    return {values:this.values,layers,error};
  }
}
