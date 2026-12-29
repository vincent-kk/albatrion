import { ARRAY, OBJECT } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { isDeepSame } from '../values/isDeepSame';
import { readWhole } from './readWhole';
import { isOwnList } from './isOwnValue/isOwnList';
import { isOwnRecord } from './isOwnValue/isOwnRecord';

/**
 * Tell whether a value equals what a field itself holds, before any output option leaves something out: an empty
 * string, object or array below it counts. A container without an array or object source holds a value only when a
 * child does, so it equals `undefined` and neither `{}` nor `[]`, which its reading shows. A scalar has to equal the source
 * too: `1` read from `"1"` is another value once the field accepts strings.
 * A place below the field that is given nothing has to keep no source either, also none that its type cannot read: it would
 * show again once the type changes. For the field itself the caller asks (`isMisfit`).
 * The comparison stops at the first difference and builds nothing.
 * @param state - The state; reads the solved values and the stored sources of the field's subtree.
 * @param id - A live field occurrence, or one that is not live and holds no value then.
 * @param value - The value to compare, already copied on entry; a key given as `undefined` counts as a difference.
 * @returns True when a write of `value` would change nothing the field holds.
 */
export function isOwnValue(
  state: FormReading,
  id: number,
  value: unknown,
): boolean {
  const kind = state.kind[id];
  if (!state.live[id]) return isDeepSame(value, state.ownRows[state.slot[id]]);
  if (kind !== OBJECT && kind !== ARRAY)
    return (
      isDeepSame(value, state.solved[id]) &&
      isDeepSame(value, state.stored[state.slot[id]])
    );
  const source = state.stored[state.slot[id]];
  const whole = readWhole(state, id, source);
  if (whole !== undefined)
    return isDeepSame(value, whole) && isDeepSame(value, source);
  return kind === ARRAY
    ? isOwnList(state, id, value, isOwnValue)
    : isOwnRecord(state, id, value, isOwnValue);
}
