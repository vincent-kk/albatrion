// Generated grammar: a lexical resource contains a ring of object declarations. A branch binds its
// scalar reader at the occurrence and its item template to the next vertex of the same resource.
export class Occurrences {
  constructor(rings){this.rings=rings;this.serial=0;this.roots={};}
  birth(v,ring,j){
    const a={id:++this.serial,n:v.n,add:ring[j],ring,j};
    a.local=v.n+a.add;
    a.kids=v.kids.map(child=>this.birth(child,ring,(j+1)%ring.length));
    return a;
  }
  step(op){
    if(op.kind==='load')for(const [k,r] of Object.entries(this.rings))this.roots[k]=this.birth(op.value[k],r,0);
    else{
      const [k,...steps]=op.path.slice(1).split('/');let a=this.roots[k];
      for(let i=0;i+1<steps.length;i+=2)a=a.kids[Number(steps[i+1])];
      if(steps.at(-1)==='n'){a.n=op.value;a.local=a.n+a.add;}
      else if(op.kind==='insert'||op.kind==='push')a.kids.splice(op.index??a.kids.length,0,this.birth(op.value,a.ring,(a.j+1)%a.ring.length));
      else a.kids.splice(op.index??(a.kids.length-1),1);
    }
    const values=new Map(),ids=new Map();
    function display(a,p){
      const kids=a.kids.map((child,i)=>display(child,p+'/kids/'+i)),v={n:a.n,local:a.local,...(kids.length&&{kids})};
      ids.set(p,a.id);values.set(p,v);values.set(p+'/kids',kids);values.set(p+'/n',a.n);values.set(p+'/local',a.local);return v;
    }
    values.set('',Object.fromEntries(Object.entries(this.roots).map(([k,a])=>[k,display(a,'/'+k)])));
    return {values,ids,layers:[],error:null};
  }
}
