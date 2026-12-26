import type { OccurrenceRef } from '../../../../../structures/contract/types/calculator';
import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import { patchChildRefs } from '../../../utils/lifetimes/patchChildRefs';
import { readChildren } from '../../../utils/lifetimes/readChildren';

/**
 * Read the attached children in layout order, reusing the previous list while its members stay the same.
 * @param engineState - The lifetime references and changed child addresses.
 * @param state - The state at the operation boundary.
 * @param id - The live container occurrence.
 * @param previous - The preceding list when this lifetime had one.
 * @returns The frozen list of its live child references.
 */
export function readLiveChildren(engineState: EngineState, state: State, id: number, previous: readonly OccurrenceRef[] | null | undefined): readonly OccurrenceRef[] {
  if (previous && !state.injections?.regions?.has(id) && (state.kind[id] !== ARRAY || state.itemsAt[id] !== state.operation)) {
    const places = engineState.childLayouts?.get(id);
    return places ? patchChildRefs(engineState, state, id, previous, places) : previous;
  }
  const refs: OccurrenceRef[] = [];
  for (const child of readChildren(state, id)) if (state.live[child] && engineState.refGen[child] === state.gen[child]) refs.push(engineState.refOf[child]);
  let isSame = previous?.length === refs.length;
  for (let refIndex = 0; isSame && refIndex < refs.length; refIndex++) isSame = previous![refIndex] === refs[refIndex];
  return isSame ? previous! : Object.freeze(refs);
}
