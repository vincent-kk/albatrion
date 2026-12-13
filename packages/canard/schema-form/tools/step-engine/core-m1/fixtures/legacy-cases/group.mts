import { fileURLToPath as localPath } from 'node:url';
// Item 6 reduced case: a group's derived (V7), its node's liveness (V6), a handler on the group (V9), group listeners (V8).
const P = localPath(new URL('../..', import.meta.url));
const { probeEngine } = await import(process.argv[2] ?? `${P}/engine.ts`);
const { referenceEngine } = await import(`${P}/fixtures/reference/refEngine.mts`);
let fired: unknown[] = [];
const schema = { type: 'object', properties: {
  on: { type: 'boolean' }, src: { type: 'array', items: { type: 'number' } }, rec: { type: 'number' },
  a: { type: 'number' }, b: { type: 'number', controls: { derived: '../a * 10' } }, c: { type: 'number' } },
  options: { virtual: { pair: { fields: ['a', 'b'], controls: { active: '../on === true', derived: '../src',
    injectTo: (v: unknown) => { fired.push(v); return { '../rec': fired.length }; } } } } } };
for (const [name, e] of [['probe', probeEngine], ['reference', referenceEngine]] as const) {
  fired = [];
  const out: string[] = [];
  const r = e.create(schema, { on: true, src: [1, 2], a: 5, c: 1 });
  let calls = 0;
  const show = (what: string) => out.push(`${what} ${JSON.stringify(r.value)} pair=${JSON.stringify(r.find('/pair')?.value ?? 'absent')} fired=${JSON.stringify(fired)} listener=${calls}`);
  show('load');
  r.find('/pair')?.subscribe(() => calls++);
  r.find('/src').setValue([3]); show('src<-[3]');
  r.find('/src').setValue([7, 8]); show('src<-[7,8]');
  r.find('/c').setValue(2); show('c<-2');
  r.find('/on').setValue(false); show('on<-false');
  r.find('/a').setValue(4); show('a<-4');
  r.find('/on').setValue(true); show('on<-true');
  console.log(name + '\n  ' + out.join('\n  '));
}
