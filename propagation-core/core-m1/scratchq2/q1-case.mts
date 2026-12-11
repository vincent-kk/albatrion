// Q1 reduced case: a gate that throws (member access on undefined), then a write outside its reads.
const P = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1';
const E = await import(process.argv[2] ?? `${P}/engine.ts`);
const schema = { type: 'object', properties: { x: { type: 'object', properties: { y: { type: 'number' } } }, s: { type: 'number' },
  g: { type: 'number', controls: { active: '((../x)["y"])["z"] === 1' } } } };
const instrument = E.createInstrument(); const r = E.probeEngine.create(schema, { g: 1 }, undefined, instrument);
const f = (r as any).form;
const line = (label: string) => console.log(label, "throws", instrument.throws, 'g', JSON.stringify(r.value));
line('load');
r.find('/s').setValue(1);
line('write /s');
r.find('/x').setValue({ y: 2 });
line('write /x');
