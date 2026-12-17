import type { State } from '../../../../structures/state/types/state';
import { enqueue } from '../queue/enqueue';

/**
 * Wake whole-host guards when any descendant source of their host changes (MODEL 156–160).
 * @param state - Current Solve, including enclosing array instances.
 * @param slot - Mounted slot whose source changed.
 */
export function enqueueStoredHostReaders(state: State, slot: number): void {
  for (let field = slot; field >= 0; field = state.parent[field]) {
    const graph = state.template[field];
    const readers = graph.storedHostReaders?.get(graph.slot[state.local[field]]);
    const instance = state.instanceMap[field];
    if (readers) for (const local of readers) enqueue(state, instance[local]);
  }
}
