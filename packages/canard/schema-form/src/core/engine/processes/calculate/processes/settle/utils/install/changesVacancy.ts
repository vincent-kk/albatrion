import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { matchesContainerKind } from '../../../../structures/state/utils/readings/matchesContainerKind';

/**
 * Tell whether a new source makes a live array item vacant or fills a vacant one (`lacksOwnReading`). Its reading then
 * changes between undefined and an empty container although no child and no extent changes.
 * @param state - The mounted state; read before the source is stored.
 * @param id - The container receiving the source.
 * @param next - The source about to be stored.
 * @returns True when the item can read exactly one of the two sources.
 */
export function changesVacancy(
  state: State,
  id: number,
  next: unknown,
): boolean {
  if (!state.live[id] || state.kind[state.parent[id]] !== ARRAY) return false;
  const kind = state.kind[id];
  return (
    matchesContainerKind(kind, state.stored[state.slot[id]]) !==
    matchesContainerKind(kind, next)
  );
}
