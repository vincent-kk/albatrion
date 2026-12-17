import {admit,join} from './model.mjs';
export function joinedFamily(w,i) {
  const on=i===1, root='/tree',arr=root+'/kids',first=arr+'/0',second=arr+'/1',target=second+'/kids';
  const rule='#/$defs/N/properties/signal/controls/injectTo',formula='#/$defs/N/properties/kids/controls/derived';
  const own=new Map(),volume=new Map(),layers=[],events=[],transient=new Map(),values=new Map();
  const request=(path,d,owner=path,lineage=new Map(),address=path.split('/').slice(1))=>({owner,path,lineage,address,d,order:0});
  const signals=[first,second].map(p=>p+'/signal');
  if(!i)events.push(root+'/signal');events.push(...signals);
  let error=null,children=[],mark,storedWidth=0;
  if(on){
    const charged=admit(signals.map(p=>request(p,rule)),own,volume);
    const writes=join(...charged.plan.map(r=>r.next));
    const positions=Array.from({length:w},(_,j)=>request(target+'/'+j,formula,target,writes,['tree','kids',1,'kids',j]));
    const layer=admit(positions,own,volume);
    if(layer.members)error={kind:'materialize',members:layer.members};
    else {
      layers.push(positions.map(r=>r.path).sort());
      const newborn=layer.plan.map((r,j)=>{
        const path=r.path+'/signal';const req=request(path,rule,path,r.next,[...r.address,'signal']);
        transient.set(14+4*j+1,path);return req;
      });
      const fires=admit(newborn,own,volume);
      if(fires.members)error={kind:'inject',members:fires.members};
      else {events.push(...newborn.map(r=>r.path));children=positions.map(()=>({}));mark=1;storedWidth=w;}
    }
  } else if(i===2&&w<512)storedWidth=w;
  function node(p,signal,mark,kids){
    const v={...(signal!==undefined&&{signal}),...(mark!==undefined&&{mark}),...(kids.length&&{kids})};
    values.set(p,v);values.set(p+'/signal',signal);values.set(p+'/mark',mark);values.set(p+'/kids',kids);return v;
  }
  children.forEach((_,j)=>node(target+'/'+j,undefined,undefined,[]));
  const tree=node(root,undefined,undefined,[node(first,on?1:0,mark,[]),node(second,on?2:0,undefined,children)]);
  values.set('/width',storedWidth);values.set('',{width:storedWidth,tree});
  return {values,layers,events,error,transient};
}
