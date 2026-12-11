// Usage (from the verify package dir): node --import tsx corpus-defaults.mts [engine.ts]
// Probe C item 2: the reference's own default-readiness corpus (fixtures/defaultReadinessCases.ts). Each case loads
// (and optionally writes or resets one path) on the probe; the root value is compared with the case's asserted output.
// A case the probe cannot compile is counted as unsupported with its reason.
const R = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/__tests__/step-reference';
const { defaultReadinessCases } = await import(`${R}/fixtures/defaultReadinessCases.ts`);
const { probeEngine } = await import(process.argv[2] ?? '/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1/engine.ts');
const same = (a: any, b: any): boolean => {
  if (a === b || (a !== a && b !== b)) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => k in b && same(a[k], b[k]));
};
let agree = 0, differ = 0, unsupported = 0;
const reasons: Record<string, number> = {};
for (const c of defaultReadinessCases.flat()) {
  try {
    const root = probeEngine.create(c.schema, c.load ?? {});
    if (c.write) {
      if ((c.write as any).kind === 'reset') (root as any).find((c.write as any).path || '/').resetSubtree();
      else (root as any).find((c.write as any).path || '/').setValue((c.write as any).value);
    }
    if (same(root.value, c.output)) agree++;
    else { differ++; console.log('DIFFER', c.title, JSON.stringify(root.value), 'expected', JSON.stringify(c.output)); }
  } catch (e) {
    const m = String(e).slice(0, 70);
    if (!m.includes('unsupported')) { differ++; console.log('THROW', c.title, m); continue; }
    unsupported++;
    reasons[m] = (reasons[m] ?? 0) + 1;
  }
}
console.log(`corpus-defaults agree=${agree} differ=${differ} unsupported=${unsupported} reasons=${JSON.stringify(reasons)}`);
