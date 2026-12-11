// Wrapper of collectSolvedView: after the present engine's view is collected, compares every live field's reading
// with the reference selector over the contract input (compareSolvedView.mts).
import { collectSolvedView as original } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/settle/solve/utils/view/collectSolvedView.ts';
import { layoutDrafts } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/settle/solve/utils/view/layoutDrafts.ts';
import { compareSolvedView } from './compareSolvedView.mts';

export const collectSolvedView: typeof original = (input, solution) => {
  const decisions = layoutDrafts.get(solution)?.decisions;
  const result = original(input, solution);
  try {
    compareSolvedView(input.blueprint, result.view.fields, decisions);
  } catch (error) {
    (globalThis as any).__c1?.record({ cause: "harness", message: String((error as Error)?.message ?? error) }, input.blueprint);
  }
  return result;
};
