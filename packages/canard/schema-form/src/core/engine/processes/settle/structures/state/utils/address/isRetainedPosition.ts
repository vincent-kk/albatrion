import { ARRAY } from '../../../graph/constants/occurrenceKinds';
import type { Form } from '../../types/form';

/**
 * Test whether every enclosing repeated position survives this commit's array installations.
 * @param form - The working membership at commit.
 * @param id - The field whose setting would run.
 * @returns Whether the field still has a place for a retained source.
 */
export function isRetainedPosition(form: Form, id: number): boolean {
  for (let parent = form.parent[id]; parent >= 0; id = parent, parent = form.parent[id])
    if (form.kind[parent] === ARRAY) {
      const member = form.slot[id];
      const position = form.pos[member];
      if (position >= form.members[parent] || form.items[parent]?.[position] !== member) return false;
    }
  return true;
}
