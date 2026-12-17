import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { Form } from '../../../../structures/state/types/form';
import { readFacts } from './readFacts';
import { readTypedPath } from '../../../../structures/state/utils/address/readTypedPath';

/**
 * Read a field occurrence's current address (MODEL 86: an item's last segment is its current position): a field of the
 * form's own graph has its compiled address; an item field is its array's address, its item's position and its address
 * inside the item.
 * @param state - The engine state; reads the compiled facts.
 * @param form - The core state.
 * @param id - A field occurrence.
 * @returns The address from the root; the compiled object for a field of the form's own graph, else a new list.
 */
export function readSegments(state: EngineState, form: Form, id: number): readonly (string | number)[] {
  const own = readFacts(state, form, id).segments;
  if (form.template[id] === form.graph) return own;
  const root = form.instanceMap[id][0];
  const array = form.parent[root];
  if (form.kind[array] !== ARRAY) return readTypedPath(form, id);
  return [...readSegments(state, form, array), form.pos[root], ...own];
}
