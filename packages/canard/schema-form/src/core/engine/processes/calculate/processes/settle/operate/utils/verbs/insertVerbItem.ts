import {
  OPERATION_REPORT_VALUE_REFUSED,
  WRITER_KIND_CALLER,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type {
  SettledOutcome,
  Touch,
} from '../../../../../structures/contract/types/operationOutcome';
import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import { formatPath } from '../../../../../structures/state/utils/address/formatPath';
import { readExtent } from '../../../../../structures/state/utils/readings/readExtent';
import { resolveLiveItem } from '../../../../../structures/state/utils/selections/resolveLiveItem';
import { listRelocations } from '../../../utils/lifetimes/listRelocations';
import { readRef } from '../../../utils/lifetimes/readRef';
import type { VerbEffect } from '../../types/verbEffect';
import { insertItem } from '../inputs/insertItem';
import { settleShiftedItems } from './settleShiftedItems';

/**
 * Run a `push` or an `insert` (contract `ArrayVerb`): an index outside `0..n` changes nothing and answers
 * `n`; otherwise the items from `index` on move one position with their lifetimes (one that enters another template's
 * position ends and a fresh instance begins there, `settleShiftedItems`), a fresh item enters with its live subtree
 * (each a new lifetime), the array is touched as a list edit and the new position as a whole write, and the
 * answer is the array's length after the operation.
 * @param engineState - The engine state; gains the new lifetimes.
 * @param state - The core state.
 * @param array - The live array occurrence.
 * @param index - The position; `n` for a push.
 * @param value - The inserted value; undefined inserts an item without a value, which takes a default or starts as
 *   `startInsertedItem` decides.
 * @param segments - The array's address.
 * @param touches - Gains the caller's touches.
 *   changes and the answer is `n`.
 * @param candidates - Gains the new occurrences, then the moved ones: layout order.
 * @returns What the verb did.
 */
export function insertVerbItem(
  engineState: EngineState,
  state: State,
  array: number,
  index: number,
  value: unknown,
  segments: readonly (string | number)[],
  touches: Touch[],
  candidates: number[],
): VerbEffect {
  const items = state.items[array]!;
  const count = readExtent(state, array);
  if (!Number.isInteger(index) || index < 0 || index > count)
    return {
      departures: EMPTY_LIST,
      relocations: EMPTY_LIST,
      addressed: EMPTY_LIST,
      verbResult: { value: count },
    };
  const moved: number[] = [];
  // The members from `index` move; the vacated place the shift enters (at `count`) may end too.
  const refs = items
    .slice(index, count + 1)
    .map((item) => readRef(engineState, state, resolveLiveItem(state, item)));
  const relocations = listRelocations(
    engineState,
    refs.slice(0, count - index),
    moved,
  );
  const id = insertItem(state, array, index, value);
  if (id === null) {
    (state.inputReports ??= []).push({
      kind: OPERATION_REPORT_VALUE_REFUSED,
      path: formatPath([...segments, index]),
    });
    return {
      departures: EMPTY_LIST,
      relocations: EMPTY_LIST,
      addressed: EMPTY_LIST,
      verbResult: { value: count },
    };
  }
  const departures: SettledOutcome['departures'][number][] = [];
  const kept = settleShiftedItems(
    engineState,
    state,
    array,
    index,
    refs,
    relocations,
    departures,
    candidates,
  );
  for (const item of moved) if (state.live[item]) candidates.push(item);
  touches.push(
    { segments, isWhole: false, writer: WRITER_KIND_CALLER },
    {
      segments: [...segments, index],
      isWhole: true,
      writer: WRITER_KIND_CALLER,
    },
  );
  return {
    departures,
    relocations: kept,
    addressed: [id],
    verbResult: { value: readExtent(state, array) },
  };
}
