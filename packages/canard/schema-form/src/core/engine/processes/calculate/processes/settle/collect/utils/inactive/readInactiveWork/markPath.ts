import type { State } from '../../../../../../structures/state/types/state';

/** The children whose kept values can differ, by the container they lie in. */
export type InactiveWork = Map<number, Set<number>>;

/**
 * Mark an affected child once per containing owner, stopping at an already marked path.
 * @param state - The committed core; reads the parents.
 * @param child - An occurrence at the address whose kept values can differ.
 * @param work - Gains the address in every container around it.
 */
export function markPath(state: State, child: number, work: InactiveWork): void {
  for (let parent = state.parent[child]; parent >= 0; child = parent, parent = state.parent[child]) {
    let children = work.get(parent);
    if (!children) work.set(parent, children = new Set());
    const address = state.slot[child];
    if (children.has(address)) return;
    children.add(address);
  }
}
