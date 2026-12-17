import type { Form } from '../../../../structures/state/types/form';
import { enqueue } from '../queue/enqueue';

/**
 * Wake whole-host guards when any descendant source of their host changes (MODEL 156–160).
 * @param form - Current Solve, including enclosing array instances.
 * @param slot - Mounted slot whose source changed.
 */
export function enqueueStoredHostReaders(form: Form, slot: number): void {
  for (let field = slot; field >= 0; field = form.parent[field]) {
    const graph = form.template[field];
    const readers = graph.storedHostReaders?.get(graph.slot[form.local[field]]);
    const instance = form.instanceMap[field];
    if (readers) for (const local of readers) enqueue(form, instance[local]);
  }
}
