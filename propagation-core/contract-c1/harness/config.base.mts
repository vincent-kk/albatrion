// Conformance unit 1: hook-off baseline. The package's own config with the group from C1_GROUP and the pr profile,
// without the observers or the setup file.
const PKG = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
process.env.SCHEMA_FORM_TEST_GROUP = process.env.C1_GROUP ?? 'behavior';
process.env.SCHEMA_FORM_TEST_PROFILE = 'pr';
const base = (await import(`${PKG}/vite.config.ts`)).default;
export default { ...base, root: PKG, test: { ...base.test, env: { ...(base.test.env ?? {}), SCHEMA_FORM_TEST_PROFILE: 'pr' } } };
