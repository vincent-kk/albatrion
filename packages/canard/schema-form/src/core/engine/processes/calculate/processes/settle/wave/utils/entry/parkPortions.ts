import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { VIRTUAL } from '../../../../../structures/graph/constants/occurrenceKinds';
import { EMPTY } from '../../../../../structures/state/constants/empty';
import type { ParkedValue } from '../../../../../structures/state/types/parkedValue';
import type { State } from '../../../../../structures/state/types/state';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';

/**
 * Hand the portions of a value written to an address that was hidden to the children of the object that appears there.
 * A name a whole value leaves out is handed on as an absence; what another write gave a child stays. A rule wrote to the
 * form the wave started with, so a name no declaration offered then was a key of its object, also when its field appears.
 * @param state - The state; the children's addresses join `parked`.
 * @param id - The object that appears.
 * @param written - The value written to its address.
 * @param isInput - Whether the caller wrote it, whose value the new declarations divide.
 */
export function parkPortions(
  state: State,
  id: number,
  written: ParkedValue,
  isInput: boolean,
): void {
  if (written.isPartial) return;
  const record = isPlainObject(written.value) ? written.value : EMPTY;
  const map = state.contentMap[id];
  for (const [name, [first]] of state.contentTemplate[id].childByKey[
    state.contentLocal[id]
  ]!) {
    const child = map[first];
    if (
      state.kind[child] === VIRTUAL ||
      state.work.parked.has(state.slot[child]) ||
      (!isInput && !isReservedName(state.snapshot, child))
    )
      continue;
    state.work.parked.set(state.slot[child], {
      value: getOwnProperty(record, name),
      isPartial: false,
      isReplacing: written.isReplacing,
    });
  }
}
