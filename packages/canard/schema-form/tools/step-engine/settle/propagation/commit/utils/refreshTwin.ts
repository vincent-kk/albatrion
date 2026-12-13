import { ARRAY, OBJECT } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { acceptsNullContainer } from '../../utils/readings/acceptsNullContainer';
import { buildOutput } from '../../utils/readings/buildOutput';
import { isRecord } from '../../utils/values/isRecord';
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
 * @param p - A container occurrence (object or array).
 * @param kids - The occurrences through which `listRebuilds` reached `p` in this commit; null builds the twin in full.
 * @returns A fully built twin (null when none is kept), or whether a patch changed any placed value.
 */
export function refreshTwin(
  form: Form,
  p: number,
  kids: readonly number[] | null,
): Twin | null | boolean {
  if (!form.live[p] || !keepsTwin(form, p)) return (form.twin[p] = null);
  const twin = form.twin[p];
  if (kids === null || twin === null || needsFullBuild(form, p, twin, kids)) {
    const out = buildOutput(form, p, undefined, true);
    return (form.twin[p] = Array.isArray(out) || isRecord(out) ? out : null);
  }
  return patchTwin(form, twin, kids);
}

/** Tell whether a container keeps a twin: an array with an item template, or an object not read as a non-plain stored object. */
function keepsTwin(form: Form, p: number): boolean {
  const stored = form.stored[form.slot[p]];
  if (stored === null && acceptsNullContainer(form.tmpl[p], form.local[p])) return false;
  if (form.kind[p] === ARRAY) return form.tmpl[p].template[form.local[p]] !== null;
  if (form.kind[p] !== OBJECT) return false;
  return typeof stored !== 'object' || stored === null || Array.isArray(stored) || isRecord(stored);
}

