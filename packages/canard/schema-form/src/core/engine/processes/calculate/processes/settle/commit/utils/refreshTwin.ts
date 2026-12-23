import { isPlainObject } from '@winglet/common-utils/filter';

import { ARRAY, OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { acceptsNullContainer } from '../../../../structures/state/utils/readings/acceptsNullContainer';
import { buildOutput } from '../../../../structures/state/utils/readings/buildOutput';
import { lacksOwnReading } from '../../../../structures/state/utils/readings/lacksOwnReading';
import { needsFullBuild } from './refreshTwin/needsFullBuild';
import { patchTwin } from './refreshTwin/patchTwin';

/** Private container output kept for incremental rebuilding. */
type Twin = Record<string, unknown> | unknown[];

/**
 * Bring a container's twin to `out(p)` of the current state, patching only the places of the kids that
 * changed. A container keeps a twin while it is live and is an object whose stored source is not an accepted
 * non-plain object, or an array with an item template, and is no item without a readable source, which may be vacant; any other container's twin becomes null. A twin that is null,
 * or that `needsFullBuild` rejects, is built again with `buildOutput`; otherwise each kid's placed value (`placeChild`)
 * is set at its key or position, an object omitting an absent one as `buildOutput` does.
 * @param state - The state at commit (or at the first publication); reads the container's columns and its kids' solved
 *   values; sets `twin[p]`, which it may edit in place, and, through `buildOutput`, the cached undeclared keys.
 * @param occurrence - A container occurrence (object or array).
 * @param childOccurrences - The occurrences through which `listRebuilds` reached `p` in this commit; null builds the twin in full.
 * @returns A fully built twin (null when none is kept), or whether a patch changed any placed value.
 */
export function refreshTwin(
  state: State,
  occurrence: number,
  childOccurrences: readonly number[] | null,
): Twin | null | boolean {
  if (!state.live[occurrence] || !keepsTwin(state, occurrence)) return (state.twin[occurrence] = null);
  const twin = state.twin[occurrence];
  if (childOccurrences === null || twin === null || needsFullBuild(state, occurrence, twin, childOccurrences)) {
    const out = buildOutput(state, occurrence, undefined, true);
    return (state.twin[occurrence] = Array.isArray(out) || isPlainObject(out) ? out : null);
  }
  return patchTwin(state, twin, childOccurrences);
}

/** Tell whether a container keeps a twin: an array with an item template, or an object not read as a non-plain stored object; an item without a readable source keeps none. */
function keepsTwin(state: State, occurrence: number): boolean {
  if (lacksOwnReading(state, occurrence)) return false;
  const stored = state.stored[state.slot[occurrence]];
  if (stored === null && acceptsNullContainer(state.template[occurrence], state.local[occurrence])) return false;
  if (state.kind[occurrence] === ARRAY) return state.template[occurrence].template[state.local[occurrence]] !== null;
  if (state.kind[occurrence] !== OBJECT) return false;
  return typeof stored !== 'object' || stored === null || Array.isArray(stored) || isPlainObject(stored);
}

