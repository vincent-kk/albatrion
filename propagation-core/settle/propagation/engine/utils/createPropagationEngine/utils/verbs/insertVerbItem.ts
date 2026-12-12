import type { Report, SettledOutcome, Touch } from '../../../../../../types/engineContract/operationOutcome';
import { EMPTY_LIST } from '../../../../../constants/empty';
import { insertItem } from '../../../../../operation';
import type { EngineState } from '../../../../../types/engineState';
import type { Form } from '../../../../../types/form';
import type { VerbEffect } from '../../../../../types/verbEffect';
import { readExtent } from '../../../../../utils/readings/readExtent';
import { formatPath } from '../formatPath';
import { listRelocations } from '../lifetimes/listRelocations';
import { readRef } from '../lifetimes/readRef';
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
 * @param reports - Gains a `valueRefused` report at the new position when the value is cyclic (MODEL 65); then nothing
 *   changes and the answer is `n`.
 * @param candidates - Gains the new occurrences, then the moved ones: layout order.
 * @returns What the verb did.
 */
export function insertVerbItem(state: EngineState, form: Form, array: number, index: number, value: unknown,
  segments: readonly (string | number)[], touches: Touch[], reports: Report[], candidates: number[]): VerbEffect {
  const items = form.items[array]!;
  const count = readExtent(form, array);
  if (!Number.isInteger(index) || index < 0 || index > count) return { departures: EMPTY_LIST, relocations: EMPTY_LIST, addressed: EMPTY_LIST, verbResult: { value: count } };
  const moved: number[] = [];
  // The members from `index` move; the vacated place the shift enters (at `count`) may end too.
  const moving = items.slice(index, count);
  const refs = items.slice(index, count + 1).map((item) => readRef(state, form, item));
  const relocations = listRelocations(state, form, moving, moved);
  const id = insertItem(form, array, index, value);
  if (id === null) {
    reports.push({ kind: 'valueRefused', path: formatPath([...segments, index]) });
    return { departures: EMPTY_LIST, relocations: EMPTY_LIST, addressed: EMPTY_LIST, verbResult: { value: count } };
  }
  const departures: SettledOutcome['departures'][number][] = [];
  const kept = settleShiftedItems(state, form, array, index, refs, relocations, departures, candidates);
  for (const item of moved) if (form.live[item]) candidates.push(item);
  touches.push({ segments, isWhole: false, writer: 'caller' }, { segments: [...segments, index], isWhole: true, writer: 'caller' });
  return { departures, relocations: kept, addressed: [id], verbResult: { value: readExtent(form, array) } };
}
