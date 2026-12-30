import type { AnalysisContext } from '../../../types/analysis';
import { recordStrategyVote } from '../nodeTypes/recordStrategyVote';
import type { resolveNodeTypes } from '../nodeTypes/resolveNodeTypes';
import { dropExcludedKinds } from './settleEvidence/dropExcludedKinds';

/**
 * Settle what each declaration of a slot says about kinds and about the strategy, once for all nodes of the slot. One without
 * a type belongs to a node of every kind, and the first node publishes it, so nothing can be written on it for a later node.
 * @param context - Construction state that records the votes.
 * @param groups - The declarations of each node; they lose kinds and gain votes.
 * @returns The groups with the declarations as each node has them (`dropExcludedKinds`).
 */
export function settleEvidence(
  context: AnalysisContext,
  groups: ReturnType<typeof resolveNodeTypes>,
): ReturnType<typeof dropExcludedKinds<(typeof groups)[number]>> {
  const settled = dropExcludedKinds(groups);
  for (const { declarations, allowed } of settled)
    for (const declaration of declarations)
      recordStrategyVote(context, declaration, allowed);
  return settled;
}
