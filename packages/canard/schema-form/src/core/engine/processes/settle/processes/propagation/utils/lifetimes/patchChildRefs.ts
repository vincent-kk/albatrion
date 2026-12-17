import { childRefEdits } from '../../../../structures/contract/utils/readings/childRefEdits';
import type { ChildRefEdit } from '../../../../structures/contract/utils/readings/childRefEdits';
import type { OccurrenceRef } from '../../../../structures/contract/types/formEngine';
import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { Form } from '../../../../structures/state/types/form';
import { resolveLiveItem } from '../../../../structures/state/utils/selections/resolveLiveItem';

/**
 * Replace the changed places in the previous child layout (MODEL 84, 86).
 * @param state - Lifetime references and their occurrences.
 * @param form - The committed state, with placements unchanged.
 * @param parent - The continuing owner of the changed places.
 * @param previous - The parent's previously published child references, in layout order.
 * @param places - The changed address slots of the parent's direct children.
 * @returns The layout with those lifetimes replaced, inserted or removed.
 */
export function patchChildRefs(state: EngineState, form: Form, parent: number, previous: readonly OccurrenceRef[], places: ReadonlySet<number>): readonly OccurrenceRef[] {
  const order = form.kind[parent] === ARRAY ? form.pos : form.local;
  const refs = [...previous];
  const edits: ChildRefEdit[] = [];
  for (const slot of places) {
    const position = order[slot];
    const index = lowerBound(refs, state.idOf, form.slot, order, position);
    const ref = refs[index];
    const before = order[form.slot[state.idOf[ref]]] === position ? ref : undefined;
    const child = resolveLiveItem(form, slot);
    const after = form.live[child] && state.refGen[child] === form.gen[child] ? state.refOf[child] : undefined;
    if (before === after) continue;
    if (after === undefined) refs.splice(index, 1);
    else refs.splice(index, before === undefined ? 0 : 1, after);
    const key = order === form.pos ? String(position) : form.template[slot].key[form.local[slot]];
    edits.push({ key, before, after, position });
  }
  if (!edits.length) return previous;
  const next = Object.freeze(refs);
  childRefEdits.set(next, { edits, ids: state.idOf, slots: form.slot, order });
  return next;
}

/** Locate the next address in the immutable layout's ordering. */
function lowerBound(refs: readonly OccurrenceRef[], ids: readonly number[], slots: readonly number[], order: readonly number[], position: number): number {
  let lo = 0, hi = refs.length;
  while (lo < hi) {
    const middle = (lo + hi) >>> 1;
    if (order[slots[ids[refs[middle]]]] < position) lo = middle + 1;
    else hi = middle;
  }
  return lo;
}
