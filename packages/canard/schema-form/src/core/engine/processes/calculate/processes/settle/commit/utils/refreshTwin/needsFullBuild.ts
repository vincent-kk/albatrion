import { hasOwnProperty } from '@winglet/common-utils/lib';

import { ARRAY, LEAF, OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../../structures/state/types/form';
import { readCachedExtras } from '../../../../../structures/state/utils/readings/readCachedExtras';

/**
 * Tell whether a kept twin must be built again in full instead of patched from its kids: an object whose stored
 * source is not the one its undeclared keys were read from; an array whose length is not its member count; a kid that
 * is not a child of the container (the container itself among them) or not a field; an object kid whose declared place
 * is missing; an array kid that is not the item at its position.
 * @param form - The form at commit; reads `stored`, `extrasSrc`, `members`, `items`, `pos`, `parent`, `kind` and the
 *   kids' declared placement.
 * @param occurrence - A live container that keeps a twin (`refreshTwin`).
 * @param twin - Its kept twin: an array for an array container, a plain object for an object container.
 * @param childOccurrences - The occurrences through which `listRebuilds` reached `p` in this commit.
 * @returns True when the twin is built again with `buildOutput`.
 */
export function needsFullBuild(
  form: Form,
  occurrence: number,
  twin: Record<string, unknown> | unknown[],
  childOccurrences: readonly number[],
): boolean {
  if (Array.isArray(twin)) {
    if (twin.length !== form.members[occurrence]) return true;
  } else if (readCachedExtras(form, occurrence, form.slot[occurrence]) === undefined) return true;
  for (let childIndex = 0; childIndex < childOccurrences.length; childIndex++) if (isReshaping(form, occurrence, twin, childOccurrences[childIndex])) return true;
  return false;
}

/** Tell whether the changed occurrence has lost the place the twin reserves for it. */
function isReshaping(form: Form, left: number, twin: Record<string, unknown> | unknown[], right: number): boolean {
  const kind = form.kind[right];
  if (form.parent[right] !== left || (kind !== LEAF && kind !== OBJECT && kind !== ARRAY)) return true;
  if (Array.isArray(twin)) return form.items[left]![form.pos[form.slot[right]]] !== form.slot[right];
  return !hasOwnProperty(twin, form.template[right].key[form.local[right]]);
}
