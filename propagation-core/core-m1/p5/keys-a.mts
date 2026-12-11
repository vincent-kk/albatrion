// Usage (from the verify package dir): node --import tsx --import p5/register.mjs keys-a.mts <scenario> <sizes>
// Probe 5b item 1 / check B: object keys visited by one timed operation, by site. Counted generically for every caller
// of Object.keys / Reflect.ownKeys / Object.entries / Object.values / Object.getOwnPropertyNames / Object.assign
// (core, probe entries and the product's code alike; the site is the calling frame), plus the core's own children loop
// in `build` (engine.ts keyVisits). Patches are installed only around the one timed call.
const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { scenarios } = await import(`${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts`);
const { prepareScenario } = await import(`${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/prepareScenario.ts`);
const core: any = await import('../engine.ts');
const keyVisits = core.keyVisits ?? core.default?.keyVisits;
const { sourceArm } = await import('./sourceArm.mts');
const [scenario, sizesText] = process.argv.slice(2);
const engine = sourceArm('core').engine;
const sites = new Map<string, number>();
const siteOf = () => {
  const lines = (new Error().stack ?? '').split('\n');
  const name = (frame: string) => {
    const m = frame.match(/at (?:(\S+) )?\(?(.*):(\d+):\d+\)?$/);
    return m ? `${m[1] ?? '(anonymous)'}@${m[2].split('/').slice(-2).join('/')}:${m[3]}` : frame.trim();
  };
  return `${name(lines[4] ?? '')} <- ${name(lines[5] ?? '')}`;
};
const add = (n: number) => { const s = siteOf(); sites.set(s, (sites.get(s) ?? 0) + n); };
const originals = { keys: Object.keys, ownKeys: Reflect.ownKeys, entries: Object.entries, values: Object.values, names: Object.getOwnPropertyNames, assign: Object.assign };
const install = () => {
  Object.keys = function (o: any) { const r = originals.keys(o); add(r.length); return r; } as any;
  Reflect.ownKeys = function (o: any) { const r = originals.ownKeys(o); add(r.length); return r; } as any;
  Object.entries = function (o: any) { const r = originals.entries(o); add(r.length); return r; } as any;
  Object.values = function (o: any) { const r = originals.values(o); add(r.length); return r; } as any;
  Object.getOwnPropertyNames = function (o: any) { const r = originals.names(o); add(r.length); return r; } as any;
  Object.assign = function (t: any, ...s: any[]) { let n = 0; for (const x of s) if (x) n += originals.keys(x).length; add(n); return originals.assign(t, ...s); } as any;
};
const uninstall = () => { Object.keys = originals.keys; Reflect.ownKeys = originals.ownKeys; Object.entries = originals.entries; Object.values = originals.values; Object.getOwnPropertyNames = originals.names; Object.assign = originals.assign; };
for (const size of sizesText.split(',').map(Number)) {
  const workload = scenarios[scenario](size);
  const run = prepareScenario(workload, engine);
  sites.clear();
  keyVisits.build = 0; keyVisits.patch = 0; keyVisits.copy = 0;
  install();
  try { run(); } finally { uninstall(); }
  const built = keyVisits.build;
  if (built) sites.set('build children loop@core-m1/engine.ts', built);
  if (keyVisits.patch) sites.set('patch: changed children read@core-m1/engine.ts', keyVisits.patch);
  if (keyVisits.copy) sites.set('patch: copy of the previous output@core-m1/engine.ts', keyVisits.copy);
  const total = [...sites.values()].reduce((a, b) => a + b, 0);
  const list = [...sites.entries()].sort((a, b) => b[1] - a[1]).filter(([, v]) => v > 0).map(([k, v]) => `${v} ${k}`);
  console.log(`${scenario}\t${size}\ttotal=${total}\t${list.join(' | ')}`);
}
