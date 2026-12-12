import type { SettledOutcome, Touch } from '../../../../../../types/engineContract/operationOutcome';
import { EMPTY_LIST } from '../../../../../constants/empty';
import { clearItems, removeItem } from '../../../../../operation';
import type { EngineState } from '../../../../../types/engineState';
import type { Form } from '../../../../../types/form';
import type { VerbEffect } from '../../../../../types/verbEffect';
import { readExtent } from '../../../../../utils/readings/readExtent';
import { listDepartures } from '../lifetimes/listDepartures';
import { listRelocations } from '../lifetimes/listRelocations';
import { readRef } from '../lifetimes/readRef';
import { readFieldOutput } from '../readFieldOutput';
import { settleShiftedItems } from './settleShiftedItems';

/**
 * Run a `pop`, a `remove` or a `clear` (MODEL 86; contract `ArrayVerb`): at no item, or an index outside `0..n-1`,
 * nothing changes and there is no answer; otherwise the removed items end with their subtrees (listed before the edit,
 * with their originals), the items after them move up with their lifetimes (one that enters another template's position ends and a fresh
 * instance begins there, `settleShiftedItems`), the array is touched as a list edit, and a
 * pop or a remove answers the removed item's value read before the edit.
 * @param state - The engine state; reads the last readings.
 * @param form - The core state.
 * @param array - The live array occurrence.
 * @param kind - The verb.
 * @param index - The position for a remove; ignored otherwise.
 * @param segments - The array's address.
 * @param touches - Gains the caller's touch.
 * @param candidates - Gains the moved occurrences.
 * @returns What the verb did.
 */
export function removeVerbItems(state: EngineState, form: Form, array: number, kind: 'pop' | 'remove' | 'clear', index: number,
  segments: readonly (string | number)[], touches: Touch[], candidates: number[]): VerbEffect {
  const items = form.items[array]!;
  const count = readExtent(form, array);
  const from = kind === 'clear' ? 0 : kind === 'pop' ? count - 1 : index;
  const to = kind === 'clear' ? count : from + 1;
  if (!count || !Number.isInteger(from) || from < 0 || from >= count) return { departures: EMPTY_LIST, relocations: EMPTY_LIST, addressed: EMPTY_LIST, verbResult: undefined };
  const verbResult = kind === 'clear' ? undefined : { value: readFieldOutput(form, items[from]) };
  const departures: SettledOutcome['departures'][number][] = [];
  for (let k = from; k < to; k++) listDepartures(state, form, readRef(state, form, items[k]), departures);
  const moving = items.slice(to, count);
  const refs = moving.map((item) => readRef(state, form, item));
  const moved: number[] = [];
  const relocations = listRelocations(state, form, moving, moved);
  if (kind === 'clear') clearItems(form, array);
  else removeItem(form, array, from);
  const kept = settleShiftedItems(state, form, array, from, refs, relocations, departures, candidates);
  for (const item of moved) if (form.live[item]) candidates.push(item);
  touches.push({ segments, isWhole: false, writer: 'caller' });
  return { departures, relocations: kept, addressed: EMPTY_LIST, verbResult };
}
