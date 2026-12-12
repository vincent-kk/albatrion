import type { Form } from '../../../types/form';
import { setStored } from '../../../utils/cells/setStored';
import { copyValue } from '../../../utils/values/copyValue';
import { isRecord } from '../../../utils/values/isRecord';

/**
 * Apply a departure setting to a departing field's slot (MODEL 356, commit rule 2): `unsetOnInactive: true` clears the
 * stored source; an `inactiveValue` stores a copy of its portion at the field's path below the owner.
 * @param form - The mounted form at commit. Stores through `setStored`; counts the departure on `form.instrument`.
 * @param at - The departing field's address slot.
 * @param owner - The occurrence whose setting applies (`findDepartureOwner`).
 * @param path - The keys from the field up to the owner, the field's own first.
 */
export function applyDeparture(
  form: Form,
  at: number,
  owner: number,
  path: readonly string[],
) {
  const T = form.tmpl[owner];
  const l = form.local[owner];
  if (form.instrument && (T.unset[l] === true || T.hasInactiveValue[l]))
    form.instrument.departures++;
  if (T.unset[l] === true) setStored(form, at, undefined);
  else if (T.hasInactiveValue[l])
    setStored(form, at, copyValue(readAtPath(T.inactiveValue[l], path)));
}

/** The portion of `value` at `path` (read from its last key to its first), or undefined where a step is not keyed. */
function readAtPath(value: unknown, path: readonly string[]): unknown {
  let part = value;
  for (let k = path.length - 1; k >= 0; k--)
    part = isKeyed(part) ? part[path[k]] : undefined;
  return part;
}

/** Whether a value is read by key: a plain object, or an array (whose positions are string keys too). */
function isKeyed(value: unknown): value is Readonly<Record<string, unknown>> {
  return isRecord(value) || Array.isArray(value);
}
