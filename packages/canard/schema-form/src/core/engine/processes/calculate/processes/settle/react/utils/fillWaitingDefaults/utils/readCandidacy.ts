import { isPlainObject } from '@winglet/common-utils/filter';

import type { State } from '../../../../../../structures/state/types/state';
import { ARRAY, OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import { readDefault } from '../../readDefault';

/**
 * Whether a field of P is a default candidate (MODEL 251): live, with a selected default, and its place empty.
 * @param state - The mounted state; liveness, the selected default and the stored source are read.
 * @param id - A field of P.
 * @returns True when the field is a candidate.
 */
export function readCandidacy(state: State, id: number): boolean {
  const source = state.stored[state.slot[id]];
  if (state.graph.hasRecursiveLayout) {
    if (state.kind[id] === OBJECT && isPlainObject(source)) return false;
    if (state.kind[id] === ARRAY && Array.isArray(source)) return false;
  }
  return (
    state.live[id] &&
    readDefault(state, id) !== undefined &&
    state.readAccepted[id](state, id, source) === undefined
  );
}
