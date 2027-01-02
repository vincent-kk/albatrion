import type { State } from '../../../../structures/state/types/state';
import { hasOwnReading } from '../../../../structures/state/utils/readings/hasOwnReading';

/**
 * Tell whether a new source takes a live container's own reading away or gives it one (`hasOwnReading`). Its reading then
 * changes between undefined and an empty container although no child and no extent changes.
 * @param state - The mounted state; read before the source is stored.
 * @param id - The container receiving the source.
 * @param next - The source about to be stored.
 * @returns True when the container has a reading of its own with exactly one of the two sources.
 */
export const changesVacancy = (
  state: State,
  id: number,
  next: unknown,
): boolean =>
  state.live[id] &&
  hasOwnReading(state, id, state.stored[state.slot[id]]) !==
    hasOwnReading(state, id, next);
