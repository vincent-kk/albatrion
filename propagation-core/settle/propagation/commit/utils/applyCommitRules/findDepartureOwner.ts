import { ARRAY } from '../../../constants/occurrenceKinds';
import type { Form } from '../../../types/form';

/**
 * Find the occurrence whose departure setting a departing field takes (MODEL 356, commit rule 2: its own setting,
 * else that of its nearest departing ancestor with one), and record the field's path below it.
 * @param form - The mounted form at commit. Reads the departure settings, `parent`, `kind`, `pos`, `baseFlipAt`,
 * `wasLive` and `live`.
 * @param id - A departing field: live in `x₀`, not live now.
 * @param base - The baseline operation stamp `x₀` of this settlement; an ancestor that flipped before it is not
 * departing.
 * @param path - An empty list; this function appends the keys from the field up to the owner, the field's own first
 * (an array position as its decimal string).
 * @returns The owner's occurrence id, or -1 when no departing ancestor up to the first one that is not departing
 * declares a setting.
 */
export function findDepartureOwner(
  form: Form,
  id: number,
  base: number,
  path: string[],
): number {
  let owner = id;
  while (
    form.tmpl[owner].unset[form.local[owner]] === undefined &&
    !form.tmpl[owner].hasInactiveValue[form.local[owner]]
  ) {
    const up = form.parent[owner];
    if (
      up < 0 ||
      form.baseFlipAt[up] < base ||
      !form.wasLive[up] ||
      form.live[up]
    )
      return -1;
    path.push(
      form.kind[up] === ARRAY
        ? String(form.pos[owner])
        : form.tmpl[owner].key[form.local[owner]],
    );
    owner = up;
  }
  return owner;
}
