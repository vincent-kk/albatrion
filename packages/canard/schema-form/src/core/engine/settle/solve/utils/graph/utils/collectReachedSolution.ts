import type { SolveInput } from '../../../../types/solve';
import { collectSolvedView } from '../../view/collectSolvedView';
import { settleEquations } from '../settleEquations';
import { ownSolveInputs } from './ownSolveInputs';

/**
 * Complete one view while the predecessor comparison inputs are still available.
 * @param requested - Caller inputs for this invocation
 * @param reverseIndependent - Reverse the independent equation schedule for comparison
 * @returns The equation result and published reads with predecessor links released.
 */
export function collectReachedSolution(requested: SolveInput, reverseIndependent: boolean) {
  const { input, release } = ownSolveInputs(requested);
  try {
    const solution = settleEquations(input, reverseIndependent);
    return { solution, collected: collectSolvedView(input, solution) };
  } finally {
    release();
  }
}
