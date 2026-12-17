import { ARRAY } from '../../../graph/constants/occurrenceKinds';
import type { State } from '../../types/state';

/**
 * Test whether every enclosing repeated position survives this commit's array installations.
 * @param state - The working membership at commit.
 * @param id - The field whose setting would run.
 * @returns Whether the field still has a place for a retained source.
 */
export function isRetainedPosition(state: State, id: number): boolean {
  for (let parent = state.parent[id]; parent >= 0; id = parent, parent = state.parent[id])
    if (state.kind[parent] === ARRAY) {
      const member = state.slot[id];
      const position = state.pos[member];
      if (position >= state.members[parent] || state.items[parent]?.[position] !== member) return false;
    }
  return true;
}
