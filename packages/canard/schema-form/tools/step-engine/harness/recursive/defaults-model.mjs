import {admit} from './model.mjs';
export class DirectDefault {
  depth=0;on=false;previous=0;
  constructor(edge,fill){this.edge=edge;this.fill=fill;}
  step(op){
    if(op.kind==='load'||op.path==='/tree'){
      let v=op.kind==='load'?op.value.tree:op.value;
      this.depth=0;while(v?.[this.edge]){this.depth++;v=v[this.edge];}
    }
    if(op.path==='/on')this.on=op.value;
    const visible=Math.max(2,this.depth+1),values=new Map([['',{on:this.on}],['/on',this.on]]);
    const path=i=>'/tree'+('/'+this.edge).repeat(i);
    const events=[],transient=new Map(),own=new Map(),vol=new Map();
    for(let i=0;i<=visible;i++)values.set(path(i),{});
    let error=null,ancestry=new Map();
    if(this.fill&&(op.kind==='load'||visible>this.previous)){
      for(let i=this.depth+1;;i++){
        const p=path(i);
        if(i<=visible)ancestry=new Map();
        const r=admit([{path:p,owner:p,lineage:ancestry,d:'#/$defs/N/properties/'+this.edge+'/default',order:0}],own,vol);
        if(r.members){error={kind:'default',members:r.members};transient.set(2+i,p);break;}
        events.push(p);ancestry=r.plan[0].next;
      }
    }
    this.previous=visible;return {values,events,layers:[],error,transient};
  }
}
