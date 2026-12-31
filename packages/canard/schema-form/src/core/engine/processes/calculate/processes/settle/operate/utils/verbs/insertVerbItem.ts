import {
  OPERATION_REPORT_VALUE_REFUSED,
  WRITER_KIND_CALLER,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { Touch } from '../../../../../structures/contract/types/operationOutcome';
import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import { formatPath } from '../../../../../structures/state/utils/address/formatPath';
import { readExtent } from '../../../../../structures/state/utils/readings/readExtent';
import { listRelocations } from '../../../utils/lifetimes/listRelocations';
import { listShownRefs } from '../../../utils/lifetimes/listShownRefs';
import type { VerbEffect } from '../../types/verbEffect';
import { insertItem } from '../inputs/insertItem';

/**
 * Run a `push` or an `insert` (contract `ArrayVerb`): an index outside `0..n` changes nothing and answers
 * `n`; otherwise the items from `index` on move one position with their lifetimes (one that enters another template's
 * position ends and a fresh instance begins there, `shiftTemplates`), a fresh item enters with its live subtree
 * (each a new lifetime), the array is touched as a list edit and the new position as a whole write, and the
 * answer is the array's length after the operation.
 * @param engineState - The engine state; reads the last readings.
 * @param state - The core state.
 * @param array - The live array occurrence.
 * @param index - The position; `n` for a push.
 * @param value - The inserted value; undefined inserts an item without a value, which takes a default or starts as
 *   `startInsertedItem` decides.
 * @param segments - The array's address.
 * @param touches - Gains the caller's touches.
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
): VerbEffect {
  const items = state.items[array]!;
  const count = readExtent(state, array);
  if (!Number.isInteger(index) || index < 0 || index > count)
    return {
      movedOccurrences: EMPTY_LIST,
      relocations: EMPTY_LIST,
      addressed: EMPTY_LIST,
      verbResult: { value: count },
    };
  const moved: number[] = [];
  const refs = listShownRefs(engineState, state, items.slice(index));
  const relocations = listRelocations(engineState, refs, moved);
  const id = insertItem(state, array, index, value);
  if (id === null) {
    (state.inputReports ??= []).push({
      kind: OPERATION_REPORT_VALUE_REFUSED,
      path: formatPath([...segments, index]),
    });
    return {
      movedOccurrences: EMPTY_LIST,
      relocations: EMPTY_LIST,
      addressed: EMPTY_LIST,
      verbResult: { value: count },
    };
  }
  touches.push(
    { segments, isWhole: false, writer: WRITER_KIND_CALLER },
    {
      segments: [...segments, index],
      isWhole: true,
      writer: WRITER_KIND_CALLER,
    },
  );
  return {
    movedOccurrences: moved,
    relocations,
    addressed: [id],
    verbResult: { value: readExtent(state, array) },
  };
}
