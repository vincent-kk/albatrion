import { isArray } from '@winglet/common-utils/filter';

import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';
import { KEY_JOIN_SEPARATOR } from '@/schema-form/core/engine/foundations/constants/cacheKey';

import {
  keepMemo,
  readMemo,
} from '../../../../../../foundations/utils/cache/inputMemo';
import { nameFact } from '../../../../../../foundations/utils/cache/nameFact';
import type {
  GateCoordinate,
  SelectedFacts,
  SelectionPlan,
} from '../../../graph/types/selection';
import type { FormReading } from '../../types/formReading';
import type { State } from '../../types/state';
import { collectApplied } from './collectApplied';
import { isSelectedFacts } from './isSelectedFacts';
import { matchesGate } from './matchesGate';
import { readStandingAt } from './readStandingAt';
import { selectWalked } from './selectWalked';

/**
 * Resolve the facts the current decisions select, laid out for the value where it decides that. What the field has now stays the same object while the same contributions apply
 * in the same orders, however long ago it was selected.
 * @param state - The active Solve.
 * @param id - The mounted selector.
 * @param plan - The address's ordered gates and the facts that were used lately.
 * @param isInput - Whether the step is the first one of the caller's input.
 * @returns The fact record for the decisions currently attached to the selector.
 */
export function resolveSelection(
  state: State,
  id: number,
  plan: SelectionPlan,
  isInput: boolean,
): SelectedFacts {
  const facts = chooseByValue(state, id, selectFacts(state, id, plan), isInput);
  const installed = state.solved[id];
  return isSelectedFacts(installed) &&
    installed.key === facts.key &&
    installed.field === facts.field
    ? installed
    : facts;
}

/**
 * Take the layout of what the address will hold, where the value decides it. What waits there while nothing shows is the value if the
 * input wrote it. If a rule did, an original goes before it.
 */
function chooseByValue(
  state: State,
  id: number,
  facts: SelectedFacts,
  isInput: boolean,
): SelectedFacts {
  if (!facts.byValue) return facts;
  const slot = state.slot[state.instanceMap[id][facts.field]];
  const kept = state.stored[slot];
  const parked = state.work.parked.get(slot);
  const source =
    parked && (isInput || kept === undefined) ? parked.value : kept;
  return isArray(source) ? facts.byValue.rows : facts.byValue.names;
}

/** Select by the decisions and by where the declarations stand that several ways bring. */
function selectFacts(
  state: FormReading,
  id: number,
  plan: SelectionPlan,
): SelectedFacts {
  const map = state.instanceMap[id];
  const graph = state.template[id];
  const holds = (guard: GateCoordinate) => matchesGate(state, map, guard);
  const read = (occurrence: number) => readStandingAt(state, map, occurrence);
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
  const held = readMemo(plan.keys, key);
  if (held) return held;
  // The decisions are at hand and tell most rows apart. What a walk depends on is less, and a row that is not there has it as well.
  const facts = plan.walk
    ? selectWalked(plan, plan.walk, holds, read)
    : plan.resolve(collectApplied(plan, holds, read));
  keepMemo(plan.keys, key, facts);
  return facts;
}
