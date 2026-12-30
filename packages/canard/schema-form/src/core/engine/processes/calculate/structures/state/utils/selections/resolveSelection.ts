import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';
import { KEY_JOIN_SEPARATOR } from '@/schema-form/core/engine/foundations/constants/cacheKey';

import { nameFact } from '../../../../../../foundations/utils/cache/nameFact';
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
  // Where a declaration stands is no yes or no, but the same object while it is the same.
  let key = EMPTY_STRING;
  for (const gate of graph.reads[state.local[id]]) {
    const decision = state.solved[map[gate]];
    key +=
      decision === true
        ? 't'
        : decision === false
          ? 'f'
          : decision === undefined
            ? 'u'
            : nameFact(decision) + KEY_JOIN_SEPARATOR;
  }
  const held = readRecent(plan.keys, key);
  if (held) return held;
  const facts = resolve();
  keepRecent(plan.keys, key, facts);
  return facts;
}
