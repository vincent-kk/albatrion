// Probe 6: a Vitest config outside the repository that loads the package's own vite.config.ts (behavior group) and
// adds the probe's setup file, and for the core arm the resolver plugin of p6/plugin.mts. Run from the package
// directory with --configLoader runner (so the package config's imports resolve from its own location).
const PKG = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const HERE = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1';

export async function makeConfig(arm: 'core' | 'base' | 'corearr', p1Arm = 'new') {
  process.env.SCHEMA_FORM_TEST_GROUP = 'behavior';
  // The repository's pr profile (fixed representative seeds; every input class and assertion kept), as the CI pr
  // tier sets it: the complete local ranges (10,000 seeds per file) do not fit the probe's time cap. Both arms.
  process.env.SCHEMA_FORM_TEST_PROFILE = 'pr';
  const base = (await import(`${PKG}/vite.config.ts`)).default;
  const plugins = [...(base.plugins ?? [])];
  if (arm !== 'base') {
    const { coreRoute } = await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/harness/plugin.mts');
    plugins.unshift(coreRoute());
  }
  const log = `${HERE}/out6/instrument-${arm}.jsonl`;
  return {
    ...base,
    root: PKG,
    plugins,
    // Payment 2, unit AH: the jsdom (render) project loads the setup file below through Vite's /@fs/ route, which
    // serves only allowed directories; the workspace root stays allowed and the harness copy is added.
    server: { ...(base.server ?? {}), fs: { ...(base.server?.fs ?? {}), allow: [...(base.server?.fs?.allow ?? ['/Users/Vincent/Workspace/albatrion-worktrees/verify']), '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15'] } },
    test: {
      ...base.test,
      setupFiles: [...(base.test.setupFiles ?? []), `${HERE}/p6/setup.mts`],
      // Probe 6c: the `corearr` arm connects arrays to the core (p6/router.mts reads P6_ARRAYS).
      env: { ...(base.test.env ?? {}), P6_LOG: log, P1_ARM: p1Arm, SCHEMA_FORM_TEST_PROFILE: 'pr', ...(arm === 'corearr' ? { P6_ARRAYS: '1' } : {}) },
    },
  };
}
