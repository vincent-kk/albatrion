import {
  OPERATION_REPORT_VALUE_REFUSED,
  WRITER_KIND_CALLER,
} from '@/schema-form/core/engine/settle/constants/outcome';

import type { Touch } from '../../../../../../types/engineContract/operationOutcome';
import { EMPTY_LIST } from '../../../../../constants/empty';
import { readExtent } from '../../../../../utils/readings/readExtent';
import { resolveLiveItem } from '../../../../../utils/selections/resolveLiveItem';
import { write } from '../../../../../operation';
import type { EngineState } from '../../../../../types/engineState';
import type { Form } from '../../../../../types/form';
import type { VerbEffect } from '../../../../../types/verbEffect';
import { formatPath } from '../formatPath';
import { diffLifetimes } from '../lifetimes/diffLifetimes';
import { readVerbItem } from './readVerbItem';

/**
 * Run an `update` (MODEL 84, 86; contract `ArrayVerb`): an index outside `0..n-1` changes nothing and has no answer;
 * otherwise the item is written whole and keeps its lifetime, lifetimes below it begin and end as the whole write
 * decides, the position is touched as a whole write, and the answer is the position's output after the commit (its entry in the array's output).
 * @param state - The engine state; gains the new lifetimes.
 * @param form - The core state.
 * @param array - The live array occurrence.
 * @param index - The position.
 * @param value - The new value.
 * @param manual - Whether automatic writes are held off (the form option; a verb states no choice of its own).
 * @param segments - The array's address.
 * @param touches - Gains the caller's touch.
 * @param candidates - Gains the new occurrences below the item.
 * @returns What the verb did.
 */
export function updateVerbItem(state: EngineState, form: Form, array: number, index: number, value: unknown, manual: boolean,
  segments: readonly (string | number)[], touches: Touch[], candidates: number[]): VerbEffect {
  const items = form.items[array]!;
  if (!Number.isInteger(index) || index < 0 || index >= readExtent(form, array)) return { departures: EMPTY_LIST, relocations: EMPTY_LIST, addressed: EMPTY_LIST, verbResult: undefined };
  const item = resolveLiveItem(form, items[index]);
  write(form, item, value, manual);
  const departures = diffLifetimes(state, form, item, candidates);
  if (form.refusedInput) (form.inputReports ??= []).push({ kind: OPERATION_REPORT_VALUE_REFUSED, path: formatPath([...segments, index]) });
  else touches.push({ segments: [...segments, index], isWhole: true, writer: WRITER_KIND_CALLER });
  return { departures, relocations: EMPTY_LIST, addressed: [item], verbResult: { value: readVerbItem(form, form.items[array]![index]) } };
}
