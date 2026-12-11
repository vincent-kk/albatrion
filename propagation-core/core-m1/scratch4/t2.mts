const { referenceEngine: R } = await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/probe-core-4/scratch/refEngine.mts');
const { probeEngine: P } = await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/probe-core-4/engine.ts');
for (const [label, schema, load] of [
  ['term-absent', { type: 'object', properties: { o: { type: 'object', options: { terminal: true }, properties: { q: { type: 'number' } } }, n: { type: 'number' } } }, { n: 1 }],
  ['term-reject', { type: 'object', properties: { o: { type: 'object', options: { terminal: true }, properties: { q: { type: 'number' } } }, n: { type: 'number' } } }, { o: 'x', n: 1 }],
  ['arr-term-absent', { type: 'object', properties: { o: { type: 'array', options: { terminal: true }, items: { type: 'number' } }, n: { type: 'number' } } }, { n: 1 }],
] as any[]) {
  for (const [name, E] of [['ref', R], ['probe', P]] as any[]) {
    const root = E.create(schema, load);
    console.log(label, name, JSON.stringify(root.value), JSON.stringify(root.find('/o')?.value));
  }
}
