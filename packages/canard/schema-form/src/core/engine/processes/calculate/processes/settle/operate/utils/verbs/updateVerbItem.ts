import {
  OPERATION_REPORT_VALUE_REFUSED,
  WRITER_KIND_CALLER,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { Touch } from '../../../../../structures/contract/types/operationOutcome';
import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';
import { readExtent } from '../../../../../structures/state/utils/readings/readExtent';
import { resolveLiveItem } from '../../../../../structures/state/utils/selections/resolveLiveItem';
import { updateOwnRow } from '../inputs/updateOwnRow';
import { write } from '../inputs/write';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import type { VerbEffect } from '../../types/verbEffect';
import { formatPath } from '../../../../../structures/state/utils/address/formatPath';
import { diffLifetimes } from '../../../utils/lifetimes/diffLifetimes';
import { readVerbItem } from './readVerbItem';

/**
 * Run an `update` (contract `ArrayVerb`): an index outside `0..n-1` changes nothing and has no answer;
 * otherwise the item is written whole and keeps its lifetime, lifetimes below it begin and end as the whole write
 * decides (where no field can show, the array takes the value, `updateOwnRow`), the position is touched as a whole write, and the answer is the position's output after the commit (its entry in the array's output).
 * At a row that is off it changes nothing and answers the value the row keeps.
 * @param engineState - The engine state; gains the new lifetimes.
 * @param state - The core state.
 * @param array - The live array occurrence.
 * @param index - The position.
 * @param value - The new value.
 * @param segments - The array's address.
 * @param touches - Gains the caller's touch.
 * @param candidates - Gains the new occurrences below the item.
 * @returns What the verb did.
 */
export function updateVerbItem(engineState: EngineState, state: State, array: number, index: number, value: unknown,
  segments: readonly (string | number)[], touches: Touch[], candidates: number[]): VerbEffect {
  const items = state.items[array]!;
  if (!Number.isInteger(index) || index < 0 || index >= readExtent(state, array)) return { departures: EMPTY_LIST, relocations: EMPTY_LIST, addressed: EMPTY_LIST, verbResult: undefined };
  const item = resolveLiveItem(state, items[index]);
  if (state.live[item] || isReservedName(state, items[index])) write(state, item, value);
  else updateOwnRow(state, items[index], value);
  const departures = diffLifetimes(engineState, state, item, candidates);
  if (state.refusedInput) (state.inputReports ??= []).push({ kind: OPERATION_REPORT_VALUE_REFUSED, path: formatPath([...segments, index]) });
  else touches.push({ segments: [...segments, index], isWhole: true, writer: WRITER_KIND_CALLER });
  return { departures, relocations: EMPTY_LIST, addressed: [item], verbResult: { value: readVerbItem(state, state.items[array]![index]) } };
}
