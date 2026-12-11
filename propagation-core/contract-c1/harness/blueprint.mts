// Wrapper of the blueprint factory: counts the distinct schemas the tests construct, per test file.
import { blueprint as original } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/blueprint/blueprint.ts';

export const blueprint: typeof original = (schema, options) => {
  const result = original(schema, options);
  const state = (globalThis as any).__c1;
  if (state) {
    state.blueprints.add(result);
    if (typeof schema === 'object' && schema !== null) state.schemas.add(schema);
    else state.booleanSchemas++;
  }
  return result;
};
