import {
  WRITER_KIND_CALLER,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import {
  ARRAY_VERB_CLEAR,
} from '@/schema-form/core/engine/processes/calculate/processes/settle/operate/constants/arrayVerb';

import type { SettledOutcome, Touch } from '../../../../../structures/contract/types/operationOutcome';
import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import { clearItems } from '../inputs/clearItems';
import { removeItem } from '../inputs/removeItem';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import type { VerbEffect } from '../../types/verbEffect';
import { readExtent } from '../../../../../structures/state/utils/readings/readExtent';
import { listDepartures } from '../../../utils/lifetimes/listDepartures';
import { listRelocations } from '../../../utils/lifetimes/listRelocations';
import { resolveLiveItem } from '../../../../../structures/state/utils/selections/resolveLiveItem';
import { readRef } from '../../../utils/lifetimes/readRef';
import { readVerbItem } from './readVerbItem';
import { settleShiftedItems } from './settleShiftedItems';

/**
 * Run a `pop`, a `remove` or a `clear` (MODEL 86; contract `ArrayVerb`): at no item, or an index outside `0..n-1`,
 * nothing changes and there is no answer; otherwise the removed items end with their subtrees (listed before the edit,
 * with their originals), the items after them move up with their lifetimes (one that enters another template's position ends and a fresh
 * instance begins there, `settleShiftedItems`), the array is touched as a list edit, and a
 * pop or a remove answers the removed item's value read before the edit.
 * @param engineState - The engine state; reads the last readings.
 * @param state - The core state.
 * @param array - The live array occurrence.
 * @param kind - The verb.
 * @param index - The position for a remove; ignored otherwise.
 * @param segments - The array's address.
 * @param touches - Gains the caller's touch.
 * @param candidates - Gains the moved occurrences.
 * @returns What the verb did.
 */
export function removeVerbItems(engineState: EngineState, state: State, array: number, kind: 'pop' | 'remove' | 'clear', index: number,
  segments: readonly (string | number)[], touches: Touch[], candidates: number[]): VerbEffect {
  const items = state.items[array]!;
  const count = readExtent(state, array);
  const from = kind === ARRAY_VERB_CLEAR ? 0 : kind === 'pop' ? count - 1 : index;
  const to = kind === ARRAY_VERB_CLEAR ? count : from + 1;
  if (!count || !Number.isInteger(from) || from < 0 || from >= count) return { departures: EMPTY_LIST, relocations: EMPTY_LIST, addressed: EMPTY_LIST, verbResult: undefined };
  const verbResult = kind === ARRAY_VERB_CLEAR ? undefined : { value: readVerbItem(state, items[from]) };
  const departures: SettledOutcome['departures'][number][] = [];
  const refs = items.slice(from, count).map((item) => readRef(engineState, state, resolveLiveItem(state, item)));
  const removed = to - from;
  for (let innerIndex = 0; innerIndex < removed; innerIndex++) listDepartures(engineState, state, refs[innerIndex], departures);
  const surviving = refs.slice(removed);
  const moved: number[] = [];
  const relocations = listRelocations(engineState, surviving, moved);
  if (kind === ARRAY_VERB_CLEAR) clearItems(state, array);
  else removeItem(state, array, from);
  const kept = settleShiftedItems(engineState, state, array, from, surviving, relocations, departures, candidates);
  for (const item of moved) if (state.live[item]) candidates.push(item);
  touches.push({ segments, isWhole: false, writer: WRITER_KIND_CALLER });
  return { departures, relocations: kept, addressed: EMPTY_LIST, verbResult };
}
