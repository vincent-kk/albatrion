const { referenceEngine: R } = await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/probe-core-4/scratch/refEngine.mts');
const show = (label: string, schema: any, load: any, writes: [string, any][] = []) => {
  try {
    const root = R.create(schema, load);
    for (const [p, v] of writes) (p === '' ? root : root.find(p)).setValue(v);
    console.log(label, JSON.stringify(root.value), JSON.stringify(Object.keys(schema.properties ?? {}).map((k) => [k, root.find('/' + k)?.value])));
  } catch (e) { console.log(label, 'THROW', String(e).slice(0, 200)); }
};
show('obj-noprops', { type: 'object', properties: { o: { type: 'object' } } }, { o: { a: 1, b: 'x' } });
show('obj-extra', { type: 'object', properties: { o: { type: 'object', properties: { x: { type: 'number' } } } } }, { o: { x: 1, extra: 2 } });
show('obj-terminal', { type: 'object', properties: { o: { type: 'object', options: { terminal: true } } } }, { o: { a: 1 } });
show('arr-noitems', { type: 'object', properties: { a: { type: 'array' } } }, { a: [1, 'x', { y: 2 }] });
show('str-conv', { type: 'object', properties: { s: { type: 'string' }, n: { type: 'number' }, b: { type: 'boolean' }, i: { type: 'integer' }, z: { type: 'null' } } }, { s: 5, n: '7', b: 'true', i: 2.5, z: null });
show('union-sn', { type: 'object', properties: { u: { type: ['string', 'number'] } } }, { u: true });
show('nullable', { type: 'object', properties: { u: { type: 'number', nullable: true }, v: { type: ['number', 'null'] } } }, { u: null, v: null });
show('empty-str', { type: 'object', properties: { s: { type: 'string' }, d: { type: 'string', controls: { derived: '../s === undefined ? "u" : "d"' } } } }, { s: '' });
show('bigspell', { type: 'object', properties: { n: { type: 'number' }, m: { type: 'number' }, k: { type: 'number' } } }, { n: '9007199254740993', m: '1e3', k: ' 2' });
show('obj-null', { type: 'object', properties: { o: { type: ['object', 'null'], properties: { x: { type: 'number' } } } } }, { o: null });
