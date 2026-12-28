import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { VIRTUAL } from '../../../../../structures/graph/constants/occurrenceKinds';
import { EMPTY } from '../../../../../structures/state/constants/empty';
import type { ParkedValue } from '../../../../../structures/state/types/parkedValue';
import type { State } from '../../../../../structures/state/types/state';

/**
 * Hand the portions of a value written to an address that was hidden to the children of the object that appears there.
 * A name a whole value leaves out is handed on as an absence; what another write gave a child stays.
 * @param state - The state; the children's addresses join `parked`.
 * @param id - The object that appears.
 * @param written - The value written to its address.
 */
export function parkPortions(
  state: State,
  id: number,
  written: ParkedValue,
): void {
  if (written.isPartial) return;
  const record = isPlainObject(written.value) ? written.value : EMPTY;
  const map = state.instanceMap[id];
  for (const [name, [first]] of state.template[id].childByKey[
    state.local[id]
  ]!) {
    const child = map[first];
    if (
      state.kind[child] === VIRTUAL ||
      state.work.parked.has(state.slot[child])
    )
      continue;
    state.work.parked.set(state.slot[child], {
      value: getOwnProperty(record, name),
      isPartial: false,
      isReplacing: written.isReplacing,
    });
  }
}
