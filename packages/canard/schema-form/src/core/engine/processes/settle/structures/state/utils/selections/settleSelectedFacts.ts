import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import type { Form } from '../../types/form';
import type { SelectedFacts, SelectionPlan } from '../../../graph/types/selection';
import { collectSelected } from './collectSelected';

/**
 * Read the facts for a solved decision tuple, interning equivalent selections.
 * @param form - The active Solve.
 * @param id - The mounted selector.
 * @param plan - The address's ordered gates and canonical fact store.
 * @param readGate - The decision at an occurrence when reading an empty member at departure.
 * @returns The fact record for the decisions currently attached to the selector.
 */
export function settleSelectedFacts(form: Form, id: number, plan: SelectionPlan, readGate?: (id: number) => unknown): SelectedFacts {
  const map = form.instanceMap[id];
  const graph = form.template[id];
  let key = EMPTY_STRING;
  for (const gate of graph.reads[form.local[id]]) {
    const decision = readGate ? readGate(map[gate]) : form.solved[map[gate]];
    key += decision === true ? 't' : decision === false ? 'f' : 'u';
  }
  const held = plan.keys.get(key);
  if (held) return held;
  const [selection, contributions] = collectSelected(form, id, plan, readGate);
  const facts = plan.resolve(selection, contributions);
  plan.keys.set(key, facts);
  return facts;
}
