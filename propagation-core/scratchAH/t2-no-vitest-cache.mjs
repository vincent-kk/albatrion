// Keep the prescribed array-test wrapper from writing Vitest's results cache in the product worktree.
if (process.argv[1]?.endsWith('/vitest/vitest.mjs')) process.argv.push('--no-cache');
