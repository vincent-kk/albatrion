import type { Commit } from '../types/commit';
import type { DeclarationEvaluation } from '../types/settlementFailure';
import { StoreOverlay } from '../utils/sources/StoreOverlay';
import { evaluateInteraction } from './utils/controls/evaluateInteraction';
import { planSourceEdits } from './utils/sources/planSourceEdits';
import { planStrategySources } from './utils/sources/planStrategySources';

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
  const strategySources = input.blueprint.useSelectedStrategy
    ? planStrategySources(input)
    : undefined;
  const sources = planSourceEdits(
    strategySources ? { ...input, sources: strategySources } : input,
    evaluations,
  );
  const memory = new StoreOverlay(input.memory);
  const clearedInteractions = evaluateInteraction(input, memory, evaluations);
  const { fields, context, output } = input.solved;
  const baseline = {
    fields,
    context,
    output,
    ...(input.solved.instancesBySlot && {
      instancesBySlot: input.solved.instancesBySlot,
    }),
  };
  storeCommit({
    kind: 'solved',
    baseline,
    memory,
    sources,
    ...(strategySources && { strategySources }),
  });
  return { published: baseline, clearedInteractions, evaluations };
};
