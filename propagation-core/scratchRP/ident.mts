// Reduced cases for the array comparison. Usage (verify schema-form dir):
//   node --import tsx [--import harness/register.mjs] mini.mts
const PKG = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { buildFieldNodeTree } = await import(`${PKG}/src/core/surface/utils/binding/buildFieldNodeTree.ts`);
const { mountFieldNode } = await import(`${PKG}/src/core/surface/utils/binding/mountFieldNode.ts`);
const J = (v: unknown) => (v === undefined ? 'undef' : JSON.stringify(v));
const make = (schema: unknown, load: unknown) => {
  const root = buildFieldNodeTree({ jsonSchema: schema, defaultValue: load, context: {}, validationMode: 0 });
  mountFieldNode(root);
  return root;
};
// Unit RP item 1: identity of the array source's entries across verbs (contract path under register.mjs).
const sib: Record<string, unknown> = {};
for (let i = 0; i < 1000; i++) sib[`f${i}`] = { type: 'number' };
for (const withSibling of [false, true]) for (const n of [64, 256, 1024]) {
  const props: Record<string, unknown> = { rows: { type: 'array', items: { type: 'object', properties: { a: { type: 'number' }, b: { type: 'number', default: 2 } } } } };
  if (withSibling) props.sib = { type: 'object', properties: sib };
  const load = { rows: Array.from({ length: n }, (_, i) => ({ a: i })) };
  const r = make({ type: 'object', properties: props }, load);
  const A = r.find('/rows');
  const check = (tag: string, f: () => void, changedAt: (i: number) => boolean, shift: number) => {
    const before = A.source as unknown[];
    f();
    const after = A.source as unknown[];
    let same = 0, differ = 0, wrong = 0;
    for (let i = 0; i < after.length; i++) {
      const j = i - shift;
      const kept = j >= 0 && j < before.length && after[i] === before[j];
      if (changedAt(i)) { if (kept) wrong++; else differ++; } else if (kept) same++; else wrong++;
    }
    console.log(`n=${n} sibling=${withSibling} ${tag}: newArray=${after !== before} length=${after.length} keptEntries=${same} newEntries=${differ} wrong=${wrong} b@0=${JSON.stringify((after[0] as any)?.b)}`);
  };
  check('push', () => A.push({ a: -1 }), (i) => i === n, 0);
  check('insert0', () => A.insert(0, { a: -2 }), (i) => i === 0, 1);
  check('update5', () => A.update(5, { a: 50 }), (i) => i === 5, 0);
  check('leafWrite3', () => r.find('/rows/3/a').setValue(33), (i) => i === 3, 0);
  check('remove0', () => A.remove(0), () => false, -1);
}
