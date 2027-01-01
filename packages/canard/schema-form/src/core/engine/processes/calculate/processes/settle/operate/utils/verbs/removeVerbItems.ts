import {
  WRITER_KIND_CALLER,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import {
  ARRAY_VERB_CLEAR,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/arrayVerb';

import type { Touch } from '../../../../../structures/contract/types/operationOutcome';
import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import { clearItems } from '../inputs/clearItems';
import { removeItem } from '../inputs/removeItem';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import type { VerbEffect } from '../../types/verbEffect';
import { readExtent } from '../../../../../structures/state/utils/readings/readExtent';
import { listRelocations } from '../../../utils/lifetimes/listRelocations';
import { listShownRefs } from '../../../utils/lifetimes/listShownRefs';
import { readVerbItem } from './readVerbItem';

/**
 * Run a `pop`, a `remove` or a `clear` (contract `ArrayVerb`): at no item, or an index outside `0..n-1`,
 * nothing changes and there is no answer; otherwise the removed items end with their subtrees, the items after them move
 * up with their lifetimes (one that enters another template's position ends and a fresh instance begins there,
 * `shiftTemplates`), the array is touched as a list edit, and a
 * pop or a remove answers the removed item's value read before the edit.
 * @param engineState - The engine state; reads the last readings.
 * @param state - The core state.
 * @param array - The live array occurrence.
 * @param kind - The verb.
 * @param index - The position for a remove; ignored otherwise.
 * @param segments - The array's address.
 * @param touches - Gains the caller's touch.
 * @returns What the verb did.
 */
export function removeVerbItems(engineState: EngineState, state: State, array: number, kind: 'pop' | 'remove' | 'clear', index: number,
  segments: readonly (string | number)[], touches: Touch[]): VerbEffect {
  const items = state.items[array]!;
  const count = readExtent(state, array);
  const from = kind === ARRAY_VERB_CLEAR ? 0 : kind === 'pop' ? count - 1 : index;
  const to = kind === ARRAY_VERB_CLEAR ? count : from + 1;
  if (!count || !Number.isInteger(from) || from < 0 || from >= count) return { movedOccurrences: EMPTY_LIST, relocations: EMPTY_LIST, addressed: EMPTY_LIST, verbResult: undefined };
  const verbResult = kind === ARRAY_VERB_CLEAR ? undefined : { value: readVerbItem(state, items[from]) };
  const moved: number[] = [];
  const relocations = listRelocations(engineState, listShownRefs(engineState, state, items.slice(to, count)), moved);
  if (kind === ARRAY_VERB_CLEAR) clearItems(state, array);
  else removeItem(state, array, from);
  touches.push({ segments, isWhole: false, writer: WRITER_KIND_CALLER });
  return { movedOccurrences: moved, relocations, addressed: EMPTY_LIST, verbResult };
}
