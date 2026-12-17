// Finite grammar. Each Cartesian cell has a different authored form, load or operation sequence.
const str = {type:'string'}, flag = {type:'boolean'};
const obj = properties => ({type:'object', properties});
const arr = items => ({type:'array', items});
const gated = (field, key, policy={}) => ({...field, controls:{active:'/'+key, ...policy}});
const set = (path,value) => ({path,value});
const patch = value => ({path:'',value,merge:true});
const reset = path => ({kind:'reset',path});
const load = value => ({kind:'load',value});
const policies = [{}, {unsetOnInactive:true}, {inactiveValue:'exit'}, {unsetOnInactive:false}];
const scene = (family,id,schema,data,ops) => ({family,id,schema,ops:[load(data),...ops]});
export function* scenes() {
  for (const shape of ['pair','box','array','item','terminal']) {
    for (const [pi,policy] of policies.entries()) for(const on of [true,false]) for(const g of [true,false]) {
      const leaf = gated(str,'g',policy);
      const item = obj({x:leaf});
      const v = shape==='pair' ? gated(str,'on') :
        shape==='box' ? gated(item,'on') : shape==='terminal' ? gated({...item,options:{terminal:true}},'on') :
        shape==='item' ? arr(gated(item,'on')) : gated(arr(item),'on');
      const schema=obj({on:flag,g:flag,v,w:leaf});
      const content = x => shape==='pair' ? x : ['terminal','box'].includes(shape) ? {x,extra:1} : [{x,extra:1}];
      for(const [di,start] of [{},{v:content('A')},{w:'W',v:content('A')}].entries()) {
        const data={on,g,...start};
        const actions=[set('/on',!on),set('/g',!g),patch({v:content('B')}),patch({w:'K'}),
          set('',{on,g}),set('',{on:!on,g,v:content('C')}),reset(''),load({on:!on,g:!g,v:content('R')})];
        for(const [i,a] of actions.entries()) for(const [j,b] of actions.entries()) {
          if(i===j || (i*3+j)%4!==0) continue;
          yield scene(shape,[pi,on,g,di,i,j].join('-'),schema,data,[a,b]);
        }
      }
    }
  }
  for (const policy of ['clear','scalar','extend','short','none']) for (const itemHidden of [false,true]) for(const initial of [[],[{}],[{x:'A'}],[{}, {x:'B'}]]) {
    const exit = policy==='none'?{}: policy==='clear'?{unsetOnInactive:true}:{inactiveValue:policy==='scalar'?'gone':policy==='short'?[]:[{x:'E'},{x:'F',extra:7},{x:'G'}]};
    const element = itemHidden ? gated(obj({x:str}),'g') : obj({x:gated(str,'g')});
    const schema=obj({on:flag,g:flag,v:gated(arr(element),'on',exit)});
    for(const edit of [set('/v',[]),{kind:'insert',path:'/v',index:0,value:{x:'N'}},{kind:'remove',path:'/v',index:0},reset('/v')]) {
      yield scene('membership',JSON.stringify([policy,itemHidden,initial,edit]),schema,{on:true,g:false,v:initial},
        [set('/on',false),set('/on',true),edit,set('/g',true)]);
    }
  }
  for(const selector of ['if','oneOf','allOf']) for(const mode of ['s','o','off']) for(const value of ['3',{a:'A',extra:3},[1]]) {
    const props={mode:str}; const sb={properties:{v:str}}, ob={properties:{v:obj({a:str})}};
    const guard=k=>({properties:{mode:{const:k}},required:['mode']});
    const conditioned=(branch,k)=>({...branch,controls:{active:'./mode === "'+k+'"'}});
    const schema={...obj(props),...(selector==='if'?{allOf:[{if:guard('s'),then:sb},{if:guard('o'),then:ob}]}:
      {[selector]:[conditioned(sb,'s'),conditioned(ob,'o')]})};
    for(const next of ['s','o']) for(const first of [set('/mode','off'),patch({v:{a:'X',extra:1}})]) {
      yield scene('types',JSON.stringify([selector,mode,value,next,first]),schema,{mode,v:value},[first,set('/mode',next),set('/mode','off')]);
    }
  }
  for(const shape of ['obj','array']) {
    const v=shape==='obj'?obj({v:gated(arr(obj({x:gated(str,'g')})),'on')}):arr(gated(obj({x:str}),'g'));
    const data=shape==='obj'?{v:[{x:'A'}]}:[{x:'A'},{x:'B'}];
    for(const on of [true,false]) for(const g of [true,false]) {
      const schema=obj({on:flag,g:flag,box:gated(v,'on')});
      yield scene('hidden-parent',shape+on+g,schema,{on,g,box:data},[set('/on',false),patch({box:shape==='obj'?{v:[]}:[{x:'K'}]}),set('/on',true),set('/g',true)]);
    }
  }
  const box=gated(obj({x:{...str,default:'D'}}),'on');
  for(const on of [true,false]) for(const x of ['A',undefined,{}]) {
    yield scene('reaction','write-'+on+JSON.stringify(x),obj({on:flag,box,send:{...flag,controls:{injectTo:v=>v?{'/box/x':'B'}:{}}}}),
      {on,box:{x}},[set('/on',false),set('/send',true),set('/on',true)]);
  }
  for (const selector of ['on','g']) for(const v of ['A','B']) {
    const schema=obj({on:flag,g:flag,first:gated(obj({x:str}),selector),b:gated(str,selector)});
    yield scene('layout',selector+v,schema,{on:false,g:false},[patch({b:v}),patch({first:{x:v}})]);
  }
  const visible={...str,controls:{visible:'/on'}};
  yield scene('visible','only',obj({on:flag,v:visible}),{on:true,v:'A'},[set('/on',false),set('/on',true)]);
  yield* memberDepartureSelections();
  yield* concurrentMemberSelections();
  yield* defectScenes();
  yield* arrayOriginalScenes();
  yield* referenceSiblingScenes();
}

function* arrayOriginalScenes() {
  const array = arr({type:'number'});
  const plain = obj({open:flag,rows:array});
  const controlled = obj({open:flag,rows:gated(array,'open')});
  const data = {open:true,rows:[1]};
  const resetItem = reset('/rows/0');
  const result = (i,value) => ({i,path:'rows',value});
  const original = (id,schema,ops,expected) => ({
    ...scene('array-originals',id,schema,data,ops), referenceOracle:true, expected,
  });
  yield original('visible-direct',plain,[set('/rows',[]),set('/rows',[2]),resetItem],
    [result(2,[2]),result(3,[null])]);
  yield original('visible-merge',plain,[patch({rows:[]}),patch({rows:[2]}),resetItem],
    [result(2,[2]),result(3,[null])]);
  yield original('hidden-merge',controlled,[patch({open:false,rows:[]}),patch({open:true,rows:[2]}),resetItem],
    [result(2,[2]),result(3,[null])]);
  yield original('hidden-refill',controlled,[patch({open:false,rows:[]}),patch({rows:[2]}),set('/open',true),resetItem],
    [result(3,[2]),result(4,[null])]);
  // A direct write to the closed array can only address the lifetime held before it closed.
  const held = value => ({kind:'setHeld',path:'/rows',value});
  yield original('hidden-direct',controlled,[set('/open',false),held([]),held([2]),set('/open',true),resetItem],
    [result(4,[1]),result(5,[1])]);
}

function* memberDepartureSelections() {
  const family = 'member-departure-selection';
  const stop = obj({stopKind:str});
  const dock = {dockCode:str};
  const pickup = {stopKind:'pickup',dockCode:'old dock'};
  const replacement = [pickup,{stopKind:'dropoff',dockCode:'new dock'}];
  const publish = set('/docksPublished',true);
  const fragment = {controls:{active:'/docksPublished === true'},properties:dock};
  const draft = (items, initial, portion, tail, settings = {}, data = {}) => ({
    schema:obj({routeOpen:flag,...settings,deliveryStops:gated(arr(items),'routeOpen',{active:'/routeOpen === true',inactiveValue:portion})}),
    data:{routeOpen:true,...data,deliveryStops:[initial]},
    actions:[set('/routeOpen',false),set('/routeOpen',true),...tail,{kind:'push',path:'/deliveryStops',value:{}}],
  });
  const form = (id, built) => scene(family,id,built.schema,built.data,built.actions);
  const outsideFields = {docksPublished:flag};
  const unpublished = {docksPublished:false};
  const rootAllOf = {...stop,allOf:[fragment]};

  yield form('direct-control',draft(obj({stopKind:str,dockCode:{...str,controls:{active:'../stopKind === "pickup"'}}}),
    pickup,replacement,[set('/deliveryStops/1/stopKind','pickup')]));
  yield form('allOf-root-false',draft(rootAllOf,pickup,replacement,[publish],outsideFields,unpublished));
  yield form('allOf-root-minimal',draft({...obj({}),allOf:[fragment]},
    {},[{}, {dockCode:'new dock'}],[publish],outsideFields,unpublished));
  yield form('gated-oneOf-root',draft({...stop,oneOf:[
    fragment,{controls:{active:'/docksPublished === false'},properties:{recipient:str}},
  ]},pickup,replacement,[publish],outsideFields,unpublished));

  const root = draft(stop,pickup,replacement,[set('/carrierMode','pickup')],
    {carrierMode:str},{carrierMode:'dropoff'});
  const overlay = {deliveryStops:arr(obj(dock))};
  yield form('root-discriminator-overlay',{...root,schema:{...root.schema,
    controls:{discriminator:'carrierMode'},oneOf:[
      {properties:{carrierMode:{const:'pickup'},...overlay}},
      {properties:{carrierMode:{const:'dropoff'}}},
    ],
  }});
  yield form('root-if-overlay',{...root,schema:{...root.schema,
    if:{properties:{carrierMode:{const:'pickup'}},required:['carrierMode']},
    then:{properties:overlay},
  }});
  yield form('allOf-root-true',draft(rootAllOf,pickup,replacement,[],outsideFields,{docksPublished:true}));
}

function* concurrentMemberSelections() {
  for (const {id,schema,ops} of memberDepartureSelections()) {
    if (id !== 'root-discriminator-overlay' && id !== 'root-if-overlay') continue;
    const [initial,, ...remaining] = ops;
    const variants = [
      ['close-first', [patch({routeOpen:false,carrierMode:'pickup'})]],
      ['selection-first', [patch({carrierMode:'pickup',routeOpen:false})]],
      ['separate', [set('/routeOpen',false),set('/carrierMode','pickup')]],
    ];
    for (const [variant, transition] of variants) {
      yield scene('concurrent-member-selection',id+'/'+variant,schema,initial.value,[...transition,...remaining]);
    }
  }
}

export function* witnesses() {
  const field = (x, opts={}) => gated(x,'on',opts);
  const base = (v, more={}) => obj({on:flag,g:flag,v,...more});
  yield scene('reverse','two',base(field(str),{w:field(str)}),{on:false},[patch({w:'B'}),patch({v:'A'})]);
  for(const exit of ['gone',[],[{x:'E'}], [{extra:1,x:'E'}]]) for(const initial of [[],[{}],[{x:'A'}]])
    for(const gate of ['item','leaf']) {
      const v=field(arr(gate==='item'?gated(obj({x:str}),'g'):obj({x:gated(str,'g')})),{inactiveValue:exit});
      yield scene('exit',JSON.stringify([exit,initial,gate]),base(v),{on:true,g:false,v:initial},
        [set('/on',false),set('/on',true),set('/g',true)]);
    }
  const objV={properties:{v:obj({a:str})},controls:{active:'./mode === "o"'}};
  const strV={properties:{v:str},controls:{active:'./mode === "s"'}};
  const twins={...obj({mode:str}),allOf:[objV,strV]};
  for(const mode of ['s','off','o']) yield scene('twins',mode,twins,{mode,v:{a:'A'}},[set('/mode','off'),set('/mode','o')]);
  for(const first of [false,true]){
    const box=field(obj({x:str}));
    const send={...flag,controls:{injectTo:v=>v?{'/on':true}:{}}};
    const close={...str,default:'D',controls:{injectTo:v=>v?{'/on':false}:{}}};
    yield scene('middle',String(first),base(box,{send,close:field(close)}),{on:first,v:{x:'A'}},[set('/send',true)]);
  }
  for(const terminal of [false,true]){
    const fragment={controls:{active:'./term'},properties:{v:{type:'object',options:{terminal:true}}}};
    const schema={...obj({on:flag,term:flag,v:field(obj({a:str}))}),allOf:[fragment]};
    yield scene('strategy',String(terminal),schema,{on:true,term:terminal,v:{}},[set('',{on:false,term:false,v:{}})]);
  }
}

export function* boundaries() {
  const variant=(mode,v)=>({controls:{active:'./mode === "'+mode+'"'},properties:{v}});
  const trigger={...flag,controls:{injectTo:on=>on?{'/mode':'temp'}:{}}};
  const temporary={...str,default:'close',controls:{injectTo:x=>x==='close'?{'/mode':'off','/seen':true}:{}}};
  for(const original of [arr(obj({x:str})),obj({x:str})]){
    const schema={...obj({mode:str,trigger,seen:flag}),allOf:[variant('first',original),variant('temp',temporary)]};
    const value=original.items?[{x:'A'}]:{x:'A'};
    yield scene('transient',original.type,schema,{mode:'first',v:value},
      [set('/mode','off'),set('/trigger',true),set('/mode','first')]);
  }
  for(const element of [str,obj({x:str})]){
    for(const v of [[undefined],[null],[{}],['A']]){
      const replacement=element.type==='string'?['B']:[{x:'B'}];
      yield scene('empty-member',JSON.stringify([element.type,v,typeof v[0]]),
        obj({on:flag,g:flag,v:gated(arr(gated(element,'g')),'on',{inactiveValue:replacement})}),
        {on:true,g:false,v},[set('/on',false),set('/on',true),set('/g',true)]);
    }
  }
  for(const term of [true,false]) {
    const typed={type:'object',properties:{a:str},options:{terminal:term}};
    const schema={...obj({mode:str}),allOf:[variant('payload',{...typed,options:{terminal:true}}),variant('fields',{...typed,options:{terminal:false}})]};
    yield scene('mode-proof',String(term),schema,{mode:'off',v:{}},[set('/mode',term?'payload':'fields'),set('/mode','off')]);
  }
  const x=gated(str,'g'),objItem=obj({x});
  for(const v of [[{x:'A'},{x:'A'}],[{x:'A'},{x:'B'}]]){
    const schema=obj({g:flag,v:arr(objItem)});
    yield scene('move',JSON.stringify(v),schema,{g:false,v},[{kind:'remove',path:'/v',index:0},reset('/v/0'),set('/g',true)]);
  }
  const twins={...obj({mode:str}),allOf:[variant('s',str),variant('n',{type:'number'})]};
  for(const mode of ['s','n','off']) yield scene('kind-proof',mode,twins,{mode:'off',v:'3'},[set('/mode',mode),set('/mode','off'),set('/mode','n')]);
  for(const method of ['whole','merge']){
    const v=gated(obj({x:str,y:str}),'on');
    yield scene('inactive-write',method,obj({on:flag,v}),{on:false,v:{x:'A',y:'B',extra:1}},[
      {path:'',value:{on:false,v:{x:undefined,z:2}},merge:method==='merge'},set('/on',true)]);
  }
}

export function* reduced() {
  const leaf=gated(str,'g',{inactiveValue:'exit'});
  const v=arr(obj({x:leaf}));
  for(const initial of [true,false]) for(const nested of [true,false]){
    const schema=obj({g:flag,v:nested?v:obj({x:leaf}),w:leaf});
    const payload=nested?[{x:'A'}]:{x:'A'};
    yield scene('siblings',JSON.stringify([initial,nested]),schema,
      {g:initial,v:payload,w:'W'},[set('/g',false)]);
    yield scene('siblings','later'+nested+initial,schema,{g:initial},[set('',{g:true,v:payload}),set('/g',false)]);
  }
  for(const hide of ['clear','empty','scalar']){
    const exit=hide==='clear'?{unsetOnInactive:true}:{inactiveValue:hide==='empty'?[]:'gone'};
    const schema=obj({on:flag,g:flag,v:gated(arr(obj({x:gated(str,'g')})),'on',exit)});
    yield scene('extent',hide,schema,{on:true,g:false,v:[{x:'A'}]},[set('/on',false),set('/on',true)]);
  }
  const switcher={...obj({on:flag}),if:{properties:{on:{const:true}},required:['on']},
    then:{properties:{v:str}},else:{properties:{v:obj({x:str})}}};
  yield scene('else-supplied','whole',switcher,{on:true,v:'old'},[
    set('',{on:false,v:{x:'B',extra:7}}),set('/on',true),reset('')]);
  const splitArray=gated(arr(obj({x:str})),'on');
  yield scene('array-block','one',obj({on:flag,v:splitArray}),{on:false,v:[{x:'A'}]},[]);
  const templ=type=>({controls:{active:'./m === "'+type+'"'},properties:{v:type==='s'?str:obj({x:str})}});
  for(const m of ['s','off']){
    const schema={...obj({m:str}),allOf:[templ('s'),templ('o')]};
    yield scene('unshown',m,schema,{m,v:{x:'A'}},m==='s'?[set('/m','off')]:[]);
  }
}

export function* revisions() {
  const variant=(mode,v)=>({controls:{active:'./mode === "'+mode+'"'},properties:{v}});
  for(const defaulted of [false,true]) for(const strategy of ['fields','payload']){
    const section={...obj({x:gated(str,'g')}),...(defaulted?{default:{extra:'D'}}:{})};
    const schema={...obj({mode:str,g:flag}),allOf:[
      variant('fields',{...section,options:{terminal:false}}),variant('payload',{...section,options:{terminal:true}})]};
    for(const held of ['bad',{x:'A',extra:1},{}]){
      yield scene('revival',JSON.stringify([defaulted,strategy,held]),schema,{mode:'off',g:false},[
        set('/mode',strategy),set('/v',held),set('/mode','off'),set('/mode','payload')]);
    }
  }
  const v=gated(obj({x:gated(str,'g')}),'on');
  yield scene('both-sources','scalar',obj({on:flag,g:flag,v}),{on:true,g:false,v:{x:'A'}},[
    set('/v','bad'),set('/on',false),set('/on',true),set('/g',true)]);
  for(const value of [{extra:1,b:'B',a:'A'}, {},undefined,null]){
    const item=obj({a:str,b:str});
    yield scene('key-order',JSON.stringify(value)??'absent',obj({on:flag,v:gated(arr(item),'on')}),{on:false,v:[value]},[]);
    yield scene('object-presence',JSON.stringify(value)??'absent',obj({on:flag,v:gated(item,'on')}),{on:false,v:value},[]);
  }
}

export function* integerKey() {
  const v=gated(obj({a:str,b:str}),'on');
  yield scene('integer-key','index',obj({on:flag,v}),{on:false,v:{extra:'Z',b:'B',2:'two',a:'A'}},[]);
}

// Each table cell fixes the visible value on return and, separately, after x opens.
export function* length() {
  const keep = {unsetOnInactive:false}, clear = {unsetOnInactive:true};
  const ctl = (f,controls) => ({...f,controls});
  const x = gated(str,'xon'), xy = obj({x,y:str}), keepY = obj({x:str,y:ctl(str,keep)});
  const a = {x:'A',y:'Y'}, b = {x:'A2',y:'Y2'};
  const rk = (r) => ({inactiveValue:r});
  const y = value => ({y:value});
  const cells = [];
  function cell(id,member,initial,policy,returned,revealed=returned,prefix) {
    cells.push({id,array:{...arr(member),...(prefix?{prefixItems:prefix}:{})},initial,policy,returned,revealed});
  }
  cell('01',xy,[a],rk([]),undefined);
  cell('02',xy,[a],rk([y('R')]),[y('R')],[{x:'A',y:'R'}]);
  cell('03',xy,[a],rk([{x:'B'}]),[{}],[{x:'A'}]);
  cell('04',x,['A'],rk(['B']),[null],['A']);
  cell('05',x,['A'],rk([]),undefined);
  cell('06',xy,[a,b],rk([y('R')]),[y('R')],[{x:'A',y:'R'}]);
  cell('07',xy,[a],rk([y('R'),y('R2')]),[y('R'),y('R2')],[{x:'A',y:'R'},y('R2')]);
  for(const [i,part] of [{x:'E'},y('R'),{x:'E',y:'Q'}].entries())
    cell('08.'+(i+1),xy,[],rk([part]),[part.y?y(part.y):{}]);
  const parts=['replace','ignored','new'];
  cell('09.1',str,['first','keep'],rk(parts),['replace','keep','new'],undefined,[str,ctl(str,keep)]);
  cell('09.2',ctl(str,keep),['first','keep'],rk(parts),['first','keep','new']);
  cell('09.3',keepY,[{x:'X',y:'Y'}],rk([{x:'R'}]),[{x:'R',y:'Y'}]);
  cell('09.4',keepY,[{x:'X',y:'Y'}],rk([y('R')]),[y('Y')]);
  cell('10.1',keepY,[{x:'X',y:'Y'}],rk([]),undefined);
  cell('10.2',obj({y:ctl(str,rk('own'))}),[y('Y')],rk([]),undefined);
  cell('10.3',ctl(str,keep),['a','b','c'],rk(['r']),['a']);
  cell('11.1',xy,[a],clear,undefined);
  cell('11.2',keepY,[a,b],clear,undefined);
  cell('12',obj({y:str,z:ctl(str,clear)}),[{y:'Y',z:'Z'},{y:'Y2',z:'Z2'}],{},[y('Y'),y('Y2')]);
  for(const [i,n] of [2,1,3].entries())
    cell('13.'+(i+1),keepY,[a,b],rk(Array.from({length:n},()=>({}))),
      [y('Y'),y('Y2'),{}].slice(0,n));

  cell('nested-inherited',obj({sub:arr(str)}),[{sub:['a','b']}],rk([{sub:['R']}]),[{sub:['R']}]);
  cell('nested-keep',obj({sub:ctl(arr(str),keep)}),[{sub:['a','b']}],rk([{sub:['R']}]),[{sub:['a','b']}]);
  cell('nested-clear',obj({sub:ctl(arr(str),clear)}),[{sub:['a','b']}],rk([{sub:['R']}]),[{}]);
  cell('nested-shrink',obj({sub:arr(xy)}),[{sub:[a,b]}],rk([{sub:[y('R')]}]),
    [{sub:[y('R')]}],[{sub:[{x:'A',y:'R'}]}]);
  cell('scalar-exit',xy,[a],rk('bad'),undefined);
  cell('17',x,[],rk(['N']),[null]);
  cell('18',obj({x:gated(str,'open'),y:str}),[],rk([{x:'X',y:'R'}]),[{x:'X',y:'R'}]);
  const sibling=obj({enabled:flag,x:{...str,controls:{active:'../enabled'}},y:str});
  cell('empty-sibling',sibling,[],rk([{enabled:true,x:'B',y:'R',extra:7}]),
    [{enabled:true,y:'R',extra:7}]);
  cell('nested-new',obj({sub:arr(xy)}),[],rk([{sub:[{x:'B',y:'R',extra:7}]}]),
    [{sub:[{y:'R',extra:7}]}]);
  cell('16.new',str,[],rk(['R']),['R']);
  cell('tuple-default',str,['A','B'],rk([]),['D','E'],undefined,
    [{...str,default:'D'},{...str,default:'E'}]);

  const hide=set('/xon',false), close=set('/open',false);
  const open=set('/open',true), show=set('/xon',true);
  for(const c of cells) {
    const {id,array,initial,policy,returned,revealed}=c;
    const outer=id==='empty-sibling'?{enabled:flag}:{};
    const schema=obj({open:flag,xon:flag,...outer,v:gated(array,'open',policy)});
    const data={open:true,xon:true,...(id==='empty-sibling'?{enabled:true}:{}),v:initial};
    const first=initial[0] ?? (array.items.type==='string'?'N':y('N'));
    for(const [variant,ops] of [
      ['cycle',[hide,close,open,show]], ['load',[hide,close,load(data)]],
      ['reset-array',[hide,close,open,reset('/v'),show]],
      ['reset-member',[hide,close,open,reset('/v/0'),show]],
      ['second-departure',[hide,close,open,show,close,open]],
      ['verbs',[hide,close,open,{kind:'push',path:'/v',value:first},{kind:'remove',path:'/v',index:0},show]],
    ]) {
      const sc=scene('length',id+'/'+variant,schema,data,ops);
      if(variant==='cycle') {
        sc.expected=[{i:3,path:'v',value:returned},{i:4,path:'v',value:revealed}];
        if(id==='01') sc.expected.push({i:2,listing:[['/v',[]]]});
        if(id==='empty-sibling') sc.expected.push({i:2,listing:[['/v',returned]]},{i:3,livePath:'/v/0/x'});
      }
      if(variant==='reset-member' && id==='02') {
        sc.id='15/reset-member';
        sc.expected=[{i:4,path:'v',value:[y('Y')]},{i:5,path:'v',value:[a]}];
      }
      if(variant==='reset-member' && id==='16.new') sc.expected=[{i:4,path:'v',value:[null]}];
      yield sc;
    }
  }
  {
    const schema=obj({open:flag,v:gated(arr(str),'open',rk(['R']))});
    const sc=scene('length','16.continuing/reset-member',schema,{open:true,v:['orig']},
      [set('/v/0','edit'),close,open,reset('/v/0')]);
    sc.expected=[{i:3,path:'v',value:['R']},{i:4,path:'v',value:['orig']}];
    yield sc;
  }
  {
    const schema=obj({open:flag,v:gated({...arr(str),prefixItems:[str,{...str,default:'E'},str]},'open',rk([]))});
    const sc=scene('length','tuple-default/gap',schema,{open:true,v:[]},[close,open]);
    sc.expected=[{i:0,path:'v',value:[null,'E']},{i:1,listing:[['/v',[]]]},{i:2,path:'v',value:[null,'E']}];
    yield sc;
  }
  {
    const v=gated({...arr(str),default:['D']},'open');
    const send={...flag,controls:{injectTo:on=>on?{'/v':['I','J']}:{}}};
    const schema=obj({open:flag,send,v});
    const sc=scene('length','source-writes/default-injection',schema,{open:true,send:false},
      [close,set('/send',true),open,reset('/v')]);
    sc.expected=[{i:0,path:'v',value:['D']},{i:2,listing:[['/v',['I','J']]]},
      {i:3,path:'v',value:['I','J']},{i:4,path:'v',value:['D']}];
    yield sc;
  }
  {
    const schema=obj({open:flag,xon:flag,v:gated(arr(xy),'open',rk([{x:'B',y:'R'}]))});
    const sc=scene('length','19/open-x-while-closed',schema,{open:true,xon:false,v:[]},[close,show,open]);
    sc.expected=[{i:1,listing:[['/v',[y('R')]]]},{i:2,listing:[['/v',[y('R')]]]},{i:3,path:'v',value:[y('R')]}];
    yield sc;
  }
  {
    const schema=obj({open:flag,xon:flag,box:gated(xy,'open',rk({x:'E',y:'Q'}))});
    const sc=scene('length','20/empty-object-field',schema,{open:true,xon:false,box:y('Y')},[close,open,show]);
    sc.expected=[{i:1,listing:[['/box',y('Q')]]},{i:2,path:'box',value:y('Q')},{i:3,path:'box',value:y('Q')}];
    yield sc;
  }
  {
    const member=obj({enabled:flag,x:{...str,controls:{active:'!../enabled'}}});
    const schema=obj({open:flag,v:gated(arr(member),'open',rk([{enabled:true,x:'X'}]))});
    const sc=scene('length','sibling-before/edit-after-return',schema,{open:true,v:[]},
      [close,open,set('/v/0/enabled',false)]);
    sc.expected=[{i:1,listing:[['/v',[{enabled:true,x:'X'}]]]},{i:2,path:'v',value:[{enabled:true}]},
      {i:3,path:'v',value:[{enabled:false,x:'X'}]}];
    yield sc;
  }
  // The two sides of row 21 have the same declared field and parent replacement.
  for (const variant of ['new','object']) {
    const member=obj({x:ctl(str,rk('OWN'))});
    const array=variant==='new', key=array?'v':'box';
    const host=gated(array?arr(member):member,'open',rk(array?[{x:'R'}]:{x:'R'}));
    const sc=scene('length','21/'+variant,obj({open:flag,[key]:host}),
      {open:true,[key]:array?[]:{}},[close,open]);
    const value=array?[{x:'OWN'}]:{x:'OWN'};
    sc.expected=[{i:1,listing:[['/'+key,value]]},{i:2,path:key,value}];
    yield sc;
  }
  for(const key of ['v','box']) {
    const data={open:true,xon:true,[key]:a};
    for(const [label,value] of [['none',undefined],['y',y('R')],['x',{x:'B'}],['empty',{}]]) {
      for(const method of ['leave','write']) {
        if(method==='write' && value===undefined) continue;
        const policy=method==='leave' && value!==undefined ? rk(value) : {};
        const schema=obj({open:flag,xon:flag,[key]:gated(xy,'open',policy)});
        const steps=method==='leave'?[hide,close,open,show]:[hide,set('/'+key,value),show];
        const sc=scene('length','14.'+key+'/'+method+'-'+label,schema,data,steps);
        const yValue=label==='none'?'Y':value.y;
        const final={x:method==='write' && label==='x'?'B':'A',...(yValue?y(yValue):{})};
        sc.expected=[{i:1,path:key,value:y('Y')},{i:steps.length-1,path:key,value:yValue?y(yValue):undefined},
          {i:steps.length,path:key,value:final}];
        if(method==='leave') sc.expected.push({i:2,path:key,value:undefined},{i:2,listing:[['/'+key,final]]});
        yield sc;
      }
    }
  }
}

function* defectScenes() {
  const number = {type:'number'};
  const group = (active, properties) => ({controls:{active},properties});
  const history = (id,schema,data,ops,copyOperation) => ({
    ...scene('defects',id,schema,data,ops), referenceOracle:true, copyOperation,
  });

  const named = {...obj({mode:str}),allOf:[
    group('./mode === "s"',{value:str}),
    group('./mode === "n"',{value:{...number,default:7}}),
  ]};
  yield history('original-on-type-change',named,{mode:'s',value:'3'},[
    set('/mode','n'),reset('/value'),
  ]);

  const waiting = {...obj({g:{...str,default:'early'},f:{...str,default:'early'},o:obj({h:{...str,default:'ready'}})}),allOf:[
    group('./o/h === "ready"',{g:{default:'ready'}}),
    group('./g === "ready"',{f:{default:'ready'}}),
  ]};
  yield history('default-dependency',waiting,{},[]);

  const formula = {...obj({x:number,d:{...number,controls:{derived:'../x + 1'}},t:number}),allOf:[
    group('./d < 5',{t:{controls:{derived:'../x * 10'}}}),
  ]};
  yield history('fresh-detached-derivation',formula,{x:10,d:11,t:10},[]);

  const copied = {...obj({mode:str}),allOf:[
    group('./mode === "a"',{p:arr(str)}),
    group('./mode === "b"',{p:obj({b:str})}),
  ]};
  yield history('declared-own-key',copied,{mode:'b',p:{b:'initial'}},[set('',{mode:'b',p:{b:'B'}})],(op) => {
    const value = structuredClone(op);
    if (value.path === '') {
      const b = value.value.p.b;
      delete value.value.p.b;
      Object.defineProperty(value.value.p,'b',{get:()=>b});
    }
    return value;
  });

  const folds = obj({open:flag,a:flag,b:flag,list:{
    type:'array',controls:{active:'../open'},allOf:[
      {controls:{active:'../a'},items:str},
      {controls:{active:'../b'},items:number},
    ],
  }});
  const state = list => ({open:true,a:false,b:true,list});
  const previous = [set('/list',[5,7]),set('/open',false),set('/open',true)];
  yield history('item-fold-reset',folds,state([50,70]),[...previous,reset('/list')]);
  yield history('item-fold-load',folds,state([50,70]),[...previous,load(state([20,37]))]);
  yield history('item-fold-update',folds,state([7]),[
    {kind:'insert',path:'/list',index:0,value:8},
    {kind:'updateItem',path:'/list',index:1,value:9},
  ]);
}

/** Plain reference siblings use the field's site settings ahead of target settings. */
function* referenceSiblingScenes() {
  const family = 'reference-sibling';
  const ref = { $ref: '#/$defs/target' };
  const literal = value => ({ ...str, default: value });
  const make = (id, site, target, data, value, extras = {}, definitions = {}) => ({
    ...scene(family, id, { ...obj({ ...extras, v: site }), $defs: { target, ...definitions } }, data, []),
    referenceOracle: true,
    expected: [{ i: 0, path: 'v', value }],
  });
  for (const reverse of [false, true]) {
    yield make('G2-a/' + Number(reverse), reverse ? { default: 'SITE', ...ref } : { ...ref, default: 'SITE' },
      literal('TARGET'), {}, 'SITE');
    for (const targetFirst of [false, true]) for (const siteFirst of [false, true]) {
      const target = targetFirst ? { otherTarget: str, x: literal('TARGET') } : { x: literal('TARGET'), otherTarget: str };
      const site = siteFirst ? { otherSite: str, x: literal('SITE') } : { x: literal('SITE'), otherSite: str };
      yield make('G2-b/' + [reverse, targetFirst, siteFirst].map(Number).join(''),
        reverse ? { properties: site, ...ref } : { ...ref, properties: site }, obj(target), {}, { x: 'SITE' });
    }
  }
  yield make('G2-c', { ...ref, default: 'OUTER' }, { $ref: '#/$defs/inner', default: 'MIDDLE' },
    {}, 'OUTER', {}, { inner: literal('INNER') });
  const target = { ...str, allOf: [{ controls: { active: '../on' }, default: 'FRAGMENT' }] };
  yield make('G2-d', { ...ref, default: 'SITE' }, target, { on: true }, 'FRAGMENT', { on: flag });
  yield make('G2-e', { ...ref, default: 'SITE' }, target, { on: false }, 'SITE', { on: flag });
  const watched = make('G2-f', { ...ref, controls: { watch: ['../left'], derived: '"WATCH"' } },
    { ...str, controls: { watch: ['../right'] } }, { left: 'L', right: 'R' }, 'WATCH', { left: str, right: str });
  watched.expected.push({ i: 0, watch: 'v', value: ['../left', '../right'] });
  yield watched;
  yield make('G2-g', { ...ref, controls: { derived: '"SITE"' } },
    { ...str, controls: { derived: '"TARGET"' } }, {}, 'SITE');
}
