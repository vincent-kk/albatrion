import type { State } from '../../../../../../structures/state/types/state';

/**
 * Visit every occurrence of a row in its template's order, a field before its children. A recursive region opened in the
 * row belongs to it; the rows of an inner array do not.
 * @param state - The state; read only.
 * @param root - The root occurrence of a row or of a region.
 * @param visit - Called with each occurrence and its local index.
 */
export function visitInstance(
  state: State,
  root: number,
  visit: (id: number, local: number) => void,
): void {
  const map = state.instanceMap[root];
  const { count } = state.template[root];
  map.forEach((id, local) => {
    if (local >= count) return;
    if (state.instanceMap[id] !== map) visitInstance(state, id, visit);
    else visit(id, local);
  });
}
