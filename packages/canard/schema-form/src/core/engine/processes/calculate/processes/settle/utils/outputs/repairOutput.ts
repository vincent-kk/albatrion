import { isPlainObject } from '@winglet/common-utils/filter';

import {
  ARRAY,
  OBJECT,
} from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { acceptsNullContainer } from '../../../../structures/state/utils/readings/acceptsNullContainer';
import { buildOutput } from '../../../../structures/state/utils/readings/buildOutput';
import { needsFullBuild } from './repairOutput/needsFullBuild';
import { patchTwin } from './repairOutput/patchTwin';

/** Private container output kept for incremental rebuilding. */
type Twin = Record<string, unknown> | unknown[];

/**
 * Bring a container's twin to the output of the current state (`buildOutput`), the one way to make it. Only the places of
 * the children that changed are patched, each with the value a full build places there (`placeChild`). A container keeps a
 * twin while it is live and is an object whose stored source is not an accepted non-plain object, or an array with an item
 * template, and is no item without a readable source, which may be vacant; any other container's twin becomes null. A twin
 * that is null, or that `needsFullBuild` rejects, is built again with `buildOutput`.
 * @param state - The state at commit (or at the first publication); reads the container's columns and its children's solved
 *   values; sets `twin` of the container, which it may edit in place, and, through `buildOutput`, the cached undeclared keys.
 * @param id - A container occurrence (object or array).
 * @param children - The occurrences whose places may have changed since the twin was current, or the container itself
 *   where its own shape may have; null builds the twin in full.
 * @returns A fully built twin (null when none is kept), or whether a patch changed any placed value.
 */
export function repairOutput(
  state: State,
  id: number,
  children: readonly number[] | null,
): Twin | null | boolean {
  if (!state.live[id] || !keepsTwin(state, id)) return (state.twin[id] = null);
  const twin = state.twin[id];
  if (
    children === null ||
    twin === null ||
    needsFullBuild(state, id, twin, children)
  ) {
    const out = buildOutput(state, id, undefined, true);
    return (state.twin[id] =
      Array.isArray(out) || isPlainObject(out) ? out : null);
  }
  return patchTwin(state, twin, children);
}

/** Tell whether a container keeps a twin: an array, or an object not read as a non-plain stored object. */
function keepsTwin(state: State, occurrence: number): boolean {
  const stored = state.stored[state.slot[occurrence]];
  if (stored === null && acceptsNullContainer(state, occurrence)) return false;
  if (state.kind[occurrence] === ARRAY) return true;
  if (state.kind[occurrence] !== OBJECT) return false;
  return (
    typeof stored !== 'object' ||
    stored === null ||
    Array.isArray(stored) ||
    isPlainObject(stored)
  );
}
