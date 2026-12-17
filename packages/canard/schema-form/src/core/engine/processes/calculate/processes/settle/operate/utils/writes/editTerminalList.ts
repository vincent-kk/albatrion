import { K_ARRAY, K_OBJECT } from '../../../../../structures/contract/utils/kinds/kindBits';
import { LEAF, OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { refuseUnsupported } from '../../../utils/errors/refuseUnsupported';
import { write } from '../inputs/write';

/**
 * Apply an array membership verb to a terminal field (a leaf or an object field that is not a branch array).
 * MODEL 86: "A caller's array verb at a live field whose selected kinds exclude `array` is refused with
 * ARRAY_METHOD_ON_NON_ARRAY and leaves the form unchanged. A terminal field accepts array membership verbs only when
 * its selected kinds include `array` and exclude `object`"; MODEL 40: "A terminal array membership verb writes its
 * whole value and leaves the slot's original data intact". The whole value is the field's list reading (an absent or
 * rejected source reads absent: the empty list) with the edit applied, written as a caller's whole write.
 * @param state - The mounted state; sets `state.verbRefusal` to 'ARRAY_METHOD_ON_NON_ARRAY' when the kinds exclude
 * `array`, and otherwise changes it through `write`.
 * @param id - A live leaf or object occurrence.
 * @param what - The verb's name ('insert', 'remove', 'clear'), used in the refusal messages.
 * @param edit - Receives a copy of the current list; returns the new list, `null` for an index outside the extent
 * (unsupported, as at a branch array), or `undefined` to keep the value.
 * @throws "unsupported: ..." via refuseUnsupported when the field is not live, is a virtual group, accepts `object`
 * kinds, or `edit` returns `null`.
 */
export function editTerminalList(
  state: State,
  id: number,
  what: string,
  edit: (list: unknown[]) => unknown[] | null | undefined,
): void {
  if (!state.live[id]) refuseUnsupported(`${what} at a field that is not live`);
  const kind = state.kind[id];
  const mask =
    kind === LEAF
      ? state.template[id].accept[state.local[id]]
      : kind === OBJECT
        ? K_OBJECT
        : -1;
  if (mask === -1) refuseUnsupported(`${what} at a virtual group`);
  if ((mask & K_ARRAY) === 0) {
    state.verbRefusal = 'ARRAY_METHOD_ON_NON_ARRAY';
    return;
  }
  if ((mask & K_OBJECT) !== 0)
    refuseUnsupported(`${what} at a terminal field whose kinds include object`);
  const reading = state.readAccepted[id](state, id, state.stored[state.slot[id]]);
  const next = edit(Array.isArray(reading) ? reading.slice() : []);
  if (next === null) refuseUnsupported(`${what} index outside the extent`);
  if (next === undefined) return;
  write(state, id, next);
}
