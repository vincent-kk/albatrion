import type { BoundReactionRequest, ReactionPath, RefusedReaction } from '../../../../structures/state/types/reactionLineage';
import { assembleBudgetParticipants } from './assembleBudgetParticipants';

/**
 * Freeze refused reactions in the order the admission ledger produced.
 * @param refused - Reactions rejected before any writes or charges were installed.
 * @param formatPath - The pointer formatter used by the detecting boundary.
 * @returns Participants with their first-charge addresses for exhausted volume groups.
 */
export function readRefusedParticipants(refused: readonly RefusedReaction<BoundReactionRequest>[], formatPath: (path: ReactionPath) => string) {
  return assembleBudgetParticipants(refused.map(({ request, origin }) => [
    formatPath(request.path), request, origin && formatPath(origin.path),
  ]));
}
