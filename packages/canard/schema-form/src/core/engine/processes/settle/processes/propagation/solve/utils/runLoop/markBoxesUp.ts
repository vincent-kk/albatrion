import type { Form } from '../../../../../structures/state/types/form';

/**
 * Marks for rebuilding the produced containers of the component above a member whose value changed (MODEL 222), up to
 * the first ancestor that is not one of them or is already marked.
 * @param form - The mounted form; read only.
 * @param isBox - The component's produced containers.
 * @param dirty - The containers marked for rebuilding; gains the ancestors found.
 * @param id - The member whose value changed.
 */
export function markBoxesUp(
  form: Form,
  isBox: Set<number>,
  dirty: Set<number>,
  id: number,
) {
  for (
    let up = form.parent[id];
    up >= 0 && isBox.has(up) && !dirty.has(up);
    up = form.parent[up]
  )
    dirty.add(up);
}
