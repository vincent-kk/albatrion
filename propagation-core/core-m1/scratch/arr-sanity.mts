// Reduced item-1 case on probe and reference: a manual value of a derived item field moves with its item on a
// front insert; the inserted item takes its default and computes its formula from an outside field.
const P = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1';
const { probeEngine } = await import(`${P}/engine.ts`);
const { referenceEngine } = await import(`${P}/scratch/refEngine.mts`);
const schema = {
  type: 'object',
  properties: {
    f: { type: 'number' },
    list: { type: 'array', items: { type: 'object', properties: {
      n: { type: 'number', default: 3 },
      d: { type: 'number', controls: { derived: '../n + ../../../f' } },
      g: { type: 'number', controls: { active: '../n > 0' } },
    } } },
  },
};
for (const [name, e] of [['probe', probeEngine], ['reference', referenceEngine]] as const) {
  const root: any = (e as any).create(schema, { f: 10, list: [{ n: 1, g: 4 }] });
  const steps: unknown[] = [root.value];
  root.find('/list/0/d').setValue(99);
  steps.push(root.value);
  root.find('/list').insert(0, {});
  steps.push(root.value);
  root.find('/f').setValue(20);
  steps.push(root.value);
  root.find('/list/1/n').setValue(-1);
  steps.push(root.value, root.find('/list/1/g'));
  console.log(name, JSON.stringify(steps));
}
