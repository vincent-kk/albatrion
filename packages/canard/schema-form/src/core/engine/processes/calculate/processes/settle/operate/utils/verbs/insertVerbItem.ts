import {
  OPERATION_REPORT_VALUE_REFUSED,
  WRITER_KIND_CALLER,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { SettledOutcome, Touch } from '../../../../../structures/contract/types/operationOutcome';
import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import { insertItem } from '../inputs/insertItem';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { Form } from '../../../../../structures/state/types/form';
import type { VerbEffect } from '../../types/verbEffect';
import { readExtent } from '../../../../../structures/state/utils/readings/readExtent';
import { formatPath } from '../../../utils/lifetimes/formatPath';
import { listRelocations } from '../../../utils/lifetimes/listRelocations';
import { resolveLiveItem } from '../../../../../structures/state/utils/selections/resolveLiveItem';
import { readRef } from '../../../utils/lifetimes/readRef';
import { settleShiftedItems } from './settleShiftedItems';

/**
 * Run a `push` or an `insert` (MODEL 86; contract `ArrayVerb`): an index outside `0..n` changes nothing and answers
 * `n`; otherwise the items from `index` on move one position with their lifetimes (one that enters another template's
 * position ends and a fresh instance begins there, `settleShiftedItems`), a fresh item enters with its live subtree
 * (each a new lifetime), the array is touched as a list edit and the new position as a whole write, and the
 * answer is the array's length after the operation.
 * @param state - The engine state; gains the new lifetimes.
 * @param form - The core state.
 * @param array - The live array occurrence.
 * @param index - The position; `n` for a push.
 * @param value - The inserted value; undefined inserts an empty item.
 * @param segments - The array's address.
 * @param touches - Gains the caller's touches.
 *   changes and the answer is `n`.
 * @param candidates - Gains the new occurrences, then the moved ones: layout order.
 * @returns What the verb did.
 */
export function insertVerbItem(state: EngineState, form: Form, array: number, index: number, value: unknown,
  segments: readonly (string | number)[], touches: Touch[], candidates: number[]): VerbEffect {
  const items = form.items[array]!;
  const count = readExtent(form, array);
  if (!Number.isInteger(index) || index < 0 || index > count) return { departures: EMPTY_LIST, relocations: EMPTY_LIST, addressed: EMPTY_LIST, verbResult: { value: count } };
  const moved: number[] = [];
  // The members from `index` move; the vacated place the shift enters (at `count`) may end too.
  const refs = items.slice(index, count + 1).map((item) => readRef(state, form, resolveLiveItem(form, item)));
  const relocations = listRelocations(state, refs.slice(0, count - index), moved);
  const id = insertItem(form, array, index, value);
  if (id === null) {
    if (!form.recursiveInputRefusal) (form.inputReports ??= []).push({ kind: OPERATION_REPORT_VALUE_REFUSED, path: formatPath([...segments, index]) });
    return { departures: EMPTY_LIST, relocations: EMPTY_LIST, addressed: EMPTY_LIST, verbResult: { value: count } };
  }
  const departures: SettledOutcome['departures'][number][] = [];
  const kept = settleShiftedItems(state, form, array, index, refs, relocations, departures, candidates);
  for (const item of moved) if (form.live[item]) candidates.push(item);
  touches.push({ segments, isWhole: false, writer: WRITER_KIND_CALLER }, { segments: [...segments, index], isWhole: true, writer: WRITER_KIND_CALLER });
  return { departures, relocations: kept, addressed: [id], verbResult: { value: readExtent(form, array) } };
}
