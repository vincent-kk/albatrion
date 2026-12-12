// Conformance unit 1 harness: a Vitest config outside the repository. It loads the package's own vite.config.ts,
// fixes the behavior group and the pr profile, adds the harness setup file, and a resolver plugin that wraps two
// engine modules (the blueprint factory and collectSolvedView) with the harness's observers. Run from the package
// directory with --configLoader runner.
const PKG = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const HERE = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/contract-c1/harness';

process.env.SCHEMA_FORM_TEST_GROUP = process.env.C1_GROUP ?? 'behavior';
process.env.SCHEMA_FORM_TEST_PROFILE = 'pr';
const base = (await import(`${PKG}/vite.config.ts`)).default;
const { observeEngine } = await import(`${HERE}/plugin.mts`);

export default {
  ...base,
  root: PKG,
  plugins: [observeEngine(), ...(base.plugins ?? [])],
  test: {
    ...base.test,
    setupFiles: [...(base.test.setupFiles ?? []), `${HERE}/setup.mts`],
    env: { ...(base.test.env ?? {}), SCHEMA_FORM_TEST_PROFILE: 'pr', C1_LOG: process.env.C1_LOG ?? `${HERE}/../out/run.jsonl` },
  },
};
