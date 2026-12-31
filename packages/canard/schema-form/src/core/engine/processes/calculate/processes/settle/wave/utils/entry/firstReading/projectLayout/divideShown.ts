import { isPlainObject } from "@winglet/common-utils/filter";

import { OBJECT } from "../../../../../../../structures/graph/constants/occurrenceKinds";
import type { State } from "../../../../../../../structures/state/types/state";
import { keepOwnKeys } from "../../../../../utils/install/keepOwnKeys";

/**
 * Divide the record of an object by the fields that show below it in the first layout. Until the conditions of the step are decided a
 * received object has the names of its hidden fields as its own keys, and a field that shows has its value instead.
 * @param state - The published state, whose snapshot shows the layout already; read only.
 * @param id - An occurrence that may be an object.
 * @returns The record without the names of those fields, or undefined where the object keeps every key.
 */
export function divideShown(
  state: State,
  id: number,
): Readonly<Record<string, unknown>> | undefined {
  const { live, stored } = state.snapshot;
  const record = stored[state.slot[id]];
  if (
    state.kind[id] !== OBJECT ||
    !isPlainObject(record) ||
    !state.ownRecords.has(record)
  )
    return undefined;
  const own = keepOwnKeys(state, id, record, (_, child) => {
    const map = state.instanceMap[child];
    const twins = state.selectionAt[child]?.twins ?? [state.local[child]];
    return twins.some((twin) => live[map[twin]]);
  });
  return isPlainObject(own) &&
    Object.keys(own).length < Object.keys(record).length
    ? own
    : undefined;
}
