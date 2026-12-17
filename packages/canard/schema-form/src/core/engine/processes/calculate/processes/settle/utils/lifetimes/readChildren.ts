import { resolveLiveItem } from '../../../../structures/state/utils/selections/resolveLiveItem';
import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';

/**
 * Read the child fields of a field occurrence in layout order: an array's item roots in position order, else the
 * template's children mapped to this instance's occurrences.
 * @param form - The core state.
 * @param id - A field occurrence.
 * @returns The child occurrences, live or not; a new list for an instance occurrence.
 */
export function readChildren(form: Form, id: number): readonly number[] {
  if (form.kind[id] === ARRAY) {
    const children = form.items[id] ?? [];
    return children.map((child) => resolveLiveItem(form, child));
  }
  if (form.template[id] === form.graph) return form.graph.children[id];
  const map = form.instanceMap[id];
  return form.template[id].children[form.local[id]].map((local) => map[local]);
}
