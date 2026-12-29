import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import {
  keepRecent,
  readRecent,
} from '../../../../../../foundations/utils/cache/recentMap';
import type {
  SelectedFacts,
  SelectionPlan,
} from '../../../graph/types/selection';
import type { FormReading } from '../../types/formReading';
import { collectApplied } from './collectApplied';
import { isSelectedFacts } from './isSelectedFacts';
import { matchesGate } from './matchesGate';
import { readStandingAt } from './readStandingAt';

/**
 * Resolve the facts the current decisions select. The latest selections are kept, and what the field has now stays the same
 * object while the same contributions apply in the same orders, however long ago it was selected.
 * @param state - The active Solve.
 * @param id - The mounted selector.
 * @param plan - The address's ordered gates and latest facts.
 * @returns The fact record for the decisions currently attached to the selector.
 */
export function resolveSelection(
  state: FormReading,
  id: number,
  plan: SelectionPlan,
): SelectedFacts {
  const facts = selectFacts(state, id, plan);
  const installed = state.solved[id];
  return isSelectedFacts(installed) && installed.key === facts.key
    ? installed
    : facts;
}

/** Select by the decisions, or by the decisions and the place where that changes the order. */
function selectFacts(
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
  const held = readRecent(plan.keys, key);
  if (held) return held;
  const facts = resolve();
  keepRecent(plan.keys, key, facts);
  return facts;
}
