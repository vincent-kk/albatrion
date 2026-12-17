import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import type { State } from '../../types/state';
import type { SelectedFacts, SelectionPlan } from '../../../graph/types/selection';
import { collectSelected } from './collectSelected';

/**
 * Resolve the facts the current decisions select, interning equivalent selections.
 * @param state - The active Solve.
 * @param id - The mounted selector.
 * @param plan - The address's ordered gates and canonical fact store.
 * @param readGate - The decision at an occurrence when reading an empty member at departure.
 * @returns The fact record for the decisions currently attached to the selector.
 */
export function resolveSelection(state: State, id: number, plan: SelectionPlan, readGate?: (id: number) => unknown): SelectedFacts {
  const map = state.instanceMap[id];
  const graph = state.template[id];
  let key = EMPTY_STRING;
  for (const gate of graph.reads[state.local[id]]) {
    const decision = readGate ? readGate(map[gate]) : state.solved[map[gate]];
    key += decision === true ? 't' : decision === false ? 'f' : 'u';
  }
  const held = plan.keys.get(key);
  if (held) return held;
  const [selection, contributions] = collectSelected(state, id, plan, readGate);
  const facts = plan.resolve(selection, contributions);
  plan.keys.set(key, facts);
  return facts;
}
