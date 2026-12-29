import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import type {
  SelectedFacts,
  SelectionPlan,
} from '../../../graph/types/selection';
import type { FormReading } from '../../types/formReading';
import { collectApplied } from './collectApplied';
import { matchesGate } from './matchesGate';
import { readStandingAt } from './readStandingAt';

/**
 * Resolve the facts the current decisions select, interning equivalent selections.
 * @param state - The active Solve.
 * @param id - The mounted selector.
 * @param plan - The address's ordered gates and canonical fact store.
 * @returns The fact record for the decisions currently attached to the selector.
 */
export function resolveSelection(
  state: FormReading,
  id: number,
  plan: SelectionPlan,
): SelectedFacts {
  const map = state.instanceMap[id];
  const graph = state.template[id];
  const resolve = () =>
    plan.resolve(
      collectApplied(
        plan,
        (guard) => matchesGate(state, map, guard),
        (occurrence) => readStandingAt(state, map, occurrence),
      ),
    );
  // Where the declarations stand is no yes or no, so it is asked for each time.
  if (plan.placeOrder?.order.read.size) return resolve();
  let key = EMPTY_STRING;
  for (const gate of graph.reads[state.local[id]]) {
    const decision = state.solved[map[gate]];
    key += decision === true ? 't' : decision === false ? 'f' : 'u';
  }
  const held = plan.keys.get(key);
  if (held) return held;
  const facts = resolve();
  plan.keys.set(key, facts);
  return facts;
}
