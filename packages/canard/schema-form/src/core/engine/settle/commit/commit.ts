import type { Commit } from '../types/commit';
import type { DeclarationEvaluation } from '../types/settlementFailure';
import { StoreOverlay } from '../utils/operation/StoreOverlay';
import { evaluateInteraction } from './utils/controls/evaluateInteraction';
import { planSourceEdits } from './utils/sources/planSourceEdits';

/**
 * Publish the chosen settlement checkpoint and commit its permitted memory and source edits.
 * @param input - Selected complete solution or failing first Solve
 * @param storeCommit - Restricted capability for persistent commit fields
 * @returns Published endpoint, cleared interactions and declaration outcomes
 */
export const commit: Commit = (input, storeCommit) => {
  if (input.kind === 'firstSolveFailed') {
    storeCommit({ kind: 'firstSolveFailed', diagnostic: input.diagnostic });
    return {
      published: input.diagnostic,
      clearedInteractions: [],
      evaluations: [],
    };
  }
  const evaluations: DeclarationEvaluation[] = [];
  const sources = planSourceEdits(input, evaluations);
  const memory = new StoreOverlay(input.memory);
  const clearedInteractions = evaluateInteraction(input, memory, evaluations);
  const { fields, context, output } = input.solved;
  const baseline = { fields, context, output };
  storeCommit({ kind: 'solved', baseline, memory, sources });
  return { published: baseline, clearedInteractions, evaluations };
};
