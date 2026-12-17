import type { OccurrenceRef } from '../../../../../structures/contract/types/formEngine';
import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { Form } from '../../../../../structures/state/types/form';
import { patchChildRefs } from '../../../utils/lifetimes/patchChildRefs';
import { readChildren } from '../../../utils/lifetimes/readChildren';

/**
 * Read the attached children in layout order, reusing the previous list while its members stay the same.
 * @param state - The lifetime references and changed child addresses.
 * @param form - The form at the operation boundary.
 * @param id - The live container occurrence.
 * @param previous - The preceding list when this lifetime had one.
 * @returns The frozen list of its live child references.
 */
export function readLiveChildren(state: EngineState, form: Form, id: number, previous: readonly OccurrenceRef[] | null | undefined): readonly OccurrenceRef[] {
  if (previous && !form.injections?.regions?.has(id) && (form.kind[id] !== ARRAY || form.itemsAt[id] !== form.operation)) {
    const places = state.childLayouts?.get(id);
    return places ? patchChildRefs(state, form, id, previous, places) : previous;
  }
  const refs: OccurrenceRef[] = [];
  for (const child of readChildren(form, id)) if (form.live[child] && state.refGen[child] === form.gen[child]) refs.push(state.refOf[child]);
  let isSame = previous?.length === refs.length;
  for (let refIndex = 0; isSame && refIndex < refs.length; refIndex++) isSame = previous![refIndex] === refs[refIndex];
  return isSame ? previous! : Object.freeze(refs);
}
