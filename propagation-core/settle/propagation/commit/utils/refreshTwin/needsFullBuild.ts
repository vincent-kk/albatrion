import { ARRAY, LEAF, OBJECT } from '../../../constants/occurrenceKinds';
import type { Form } from '../../../types/form';
import { placeChild } from '../../../utils/readings/placeChild';
import { readCachedExtras } from '../../../utils/readings/readCachedExtras';

/**
 * Tell whether a kept twin must be built again in full instead of patched from its kids: an object whose stored
 * source is not the one its undeclared keys were read from; an array whose length is not its member count; a kid that
 * is not a child of the container (the container itself among them) or not a field; an object kid whose placed value
 * turns present or absent; an array kid that is not the item at its position.
 * @param form - The form at commit; reads `stored`, `extrasSrc`, `members`, `items`, `pos`, `parent`, `kind` and the
 *   kids' solved values.
 * @param p - A live container that keeps a twin (`refreshTwin`).
 * @param twin - Its kept twin: an array for an array container, a plain object for an object container.
 * @param kids - The occurrences through which `listRebuilds` reached `p` in this commit.
 * @returns True when the twin is built again with `buildOutput`.
 */
export function needsFullBuild(
  form: Form,
  p: number,
  twin: Record<string, unknown> | unknown[],
  kids: readonly number[],
): boolean {
  if (Array.isArray(twin)) {
    if (twin.length !== form.members[p]) return true;
  } else if (readCachedExtras(form, p, form.slot[p]) === undefined) return true;
  for (let i = 0; i < kids.length; i++) if (isReshaping(form, p, twin, kids[i])) return true;
  return false;
}

/** Tell whether one kid changes the twin's shape: not a field child of `p`, a key turning present or absent, or a moved item. */
function isReshaping(form: Form, p: number, twin: Record<string, unknown> | unknown[], k: number): boolean {
  const kind = form.kind[k];
  if (form.parent[k] !== p || (kind !== LEAF && kind !== OBJECT && kind !== ARRAY)) return true;
  if (Array.isArray(twin)) return form.items[p]![form.pos[k]] !== k;
  return (placeChild(form, k) !== undefined) !== Object.hasOwn(twin, form.tmpl[k].key[form.local[k]]);
}
