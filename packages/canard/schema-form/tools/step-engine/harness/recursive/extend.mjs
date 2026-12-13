// Persistent shape expansion; inactive descendants remain allocated with their stored calculated levels.
export class LevelTree {
  expanded=new Set(['/tree']);levels=[[{p:'/tree',seen:new Set(),value:{level:0}}]];
  values=new Map([['/tree',this.levels[0][0].value],['/tree/level',0],['/level',-1],['/z',0]]);
  z=0;affected=0;
  step(keys,op){
    const layers=[],out=()=>({values:this.values,layers:layers.map(a=>a.sort()),error:null});
    this.affected=0;
    if(op.path==='/z'){
      this.z=op.value;this.values.set('/z',this.z);
      this.values.set('',{...this.values.get(''),z:this.z});
      return out();
    }
    const limit=op.kind==='load'?op.value.limit:op.value;
    while(this.levels.length-1>limit){
      for(const node of this.levels.pop()){
        delete node.parent[node.key];this.affected++;
        this.values.delete(node.p);this.values.delete(node.p+'/level');
      }
    }
    const round=new Map();
    while(this.levels.length<=limit){
      const depth=this.levels.length,next=[];
      for(const parent of this.levels[depth-1])for(const key of keys){
        const p=parent.p+'/'+key,seen=new Set(parent.seen).add(key);
        const charged=parent.seen.has(key)&&!this.expanded.has(p);
        const r=(round.get(parent.p)??0)+Number(charged);
        if(charged)(layers[r-1]??=[]).push(p);
        this.expanded.add(p);round.set(p,r);
        const value={level:depth};parent.value[key]=value;
        this.values.set(p,value);this.values.set(p+'/level',depth);
        next.push({p,seen,value,key,parent:parent.value});this.affected++;
      }
      this.levels.push(next);
    }
    this.values.set('/limit',limit);
    this.values.set('',{limit,level:-1,z:this.z,tree:this.levels[0][0].value});
    return out();
  }
}
export function mixedView(width,on){
  const values=new Map(),layers=[],base='/tree/kids/0';
  let val={};const end=on?66:1;
  if(on)values.set(base+'/next'.repeat(end),{});
  for(let level=end;level;level--){
    const p=base+'/next'.repeat(level-1),kids=on&&level===end?Array.from({length:width},()=>({})):[];
    val={level,...(Object.keys(val).length&&{next:val}),...(kids.length&&{kids})};
    values.set(p,val);values.set(p+'/level',level);values.set(p+'/kids',kids);
  }
  const tree={kids:[val]};
  for(const [p,v] of [['',{on,tree}],['/on',on],['/tree',tree],['/tree/level',undefined],['/tree/kids',tree.kids]])values.set(p,v);
  if(!on)return {values,layers,error:null};
  for(let d=2;d<=65;d++)layers.push([base+'/next'.repeat(d)]);
  const owner=base+'/next'.repeat(65),arr=owner+'/kids',members=[];
  if(width>512)for(let i=0;i<width;i++)members.push({owner:arr,path:arr+'/'+i,origin:arr,schemaPath:'#/$defs/N/properties/kids/controls/derived'});
  members.push({owner,path:owner+'/next',schemaPath:'#/$defs/N/properties/next/controls/active'});
  return {values,layers,error:{kind:'materialize',members}};
}
