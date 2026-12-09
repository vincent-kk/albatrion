import type { InstanceId } from '../../../types/address';
import type { ProjectedField } from '../../types/projectedField';
import { readInstanceAtPointer } from './readInstanceAtPointer';

/**
 * Bind the path lookup of one completed walk. Created outside the view's collection so that no
 * getter of the view shares a closure scope with the projected tree.
 * @param root - The projected tree of the Solve
 * @param bindings - The Solve's slot bindings
 * @returns A keyed read whose `get` answers like `readInstanceAtPointer`
 */
export function createInstancesByPath(
  root: ProjectedField,
  bindings: { get(slot: string): InstanceId | undefined },
): Pick<ReadonlyMap<string, InstanceId>, 'get'> {
  return { get: (pointer) => readInstanceAtPointer(root, bindings, pointer) };
}
