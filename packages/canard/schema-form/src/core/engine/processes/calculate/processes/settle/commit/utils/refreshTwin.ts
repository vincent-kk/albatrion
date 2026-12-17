import { isPlainObject } from '@winglet/common-utils/filter';

import { ARRAY, OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';
import { acceptsNullContainer } from '../../../../structures/state/utils/readings/acceptsNullContainer';
import { buildOutput } from '../../../../structures/state/utils/readings/buildOutput';
import { needsFullBuild } from './refreshTwin/needsFullBuild';
import { patchTwin } from './refreshTwin/patchTwin';

/** Private container output kept for incremental rebuilding. */
type Twin = Record<string, unknown> | unknown[];

/**
 * Bring a container's twin to `out(p)` of the current state (MODEL 123), patching only the places of the kids that
 * changed. A container keeps a twin while it is live and is an object whose stored source is not an accepted
 * non-plain object, or an array with an item template; any other container's twin becomes null. A twin that is null,
 * or that `needsFullBuild` rejects, is built again with `buildOutput`; otherwise each kid's placed value (`placeChild`)
 * is set at its key or position, an object omitting an absent one as `buildOutput` does.
 * @param form - The form at commit (or at the first publication); reads the container's columns and its kids' solved
 *   values; sets `twin[p]`, which it may edit in place, and, through `buildOutput`, the cached undeclared keys.
 * @param occurrence - A container occurrence (object or array).
 * @param childOccurrences - The occurrences through which `listRebuilds` reached `p` in this commit; null builds the twin in full.
 * @returns A fully built twin (null when none is kept), or whether a patch changed any placed value.
 */
export function refreshTwin(
  form: Form,
  occurrence: number,
  childOccurrences: readonly number[] | null,
): Twin | null | boolean {
  if (!form.live[occurrence] || !keepsTwin(form, occurrence)) return (form.twin[occurrence] = null);
  const twin = form.twin[occurrence];
  if (childOccurrences === null || twin === null || needsFullBuild(form, occurrence, twin, childOccurrences)) {
    const out = buildOutput(form, occurrence, undefined, true);
    return (form.twin[occurrence] = Array.isArray(out) || isPlainObject(out) ? out : null);
  }
  return patchTwin(form, twin, childOccurrences);
}

/** Tell whether a container keeps a twin: an array with an item template, or an object not read as a non-plain stored object. */
function keepsTwin(form: Form, occurrence: number): boolean {
  const stored = form.stored[form.slot[occurrence]];
  if (stored === null && acceptsNullContainer(form.template[occurrence], form.local[occurrence])) return false;
  if (form.kind[occurrence] === ARRAY) return form.template[occurrence].template[form.local[occurrence]] !== null;
  if (form.kind[occurrence] !== OBJECT) return false;
  return typeof stored !== 'object' || stored === null || Array.isArray(stored) || isPlainObject(stored);
}

