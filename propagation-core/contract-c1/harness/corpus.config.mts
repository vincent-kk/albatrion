// Conformance unit 1: the corpus config. Same observers as config.mts, one project over harness/corpus.
const PKG = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const HERE = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/contract-c1/harness';
const { observeEngine } = await import(`${HERE}/plugin.mts`);

export default {
  root: HERE,
  plugins: [observeEngine()],
  resolve: { alias: { '@/schema-form': `${PKG}/src` } },
  server: { fs: { allow: ['/Users/Vincent/Workspace'] } },
  test: {
    globals: true,
    environment: 'node',
    include: ['corpus/*.test.ts'],
    setupFiles: [`${HERE}/setup.mts`],
    env: { C1_LOG: `${HERE}/../out/corpus.jsonl` },
  },
};
