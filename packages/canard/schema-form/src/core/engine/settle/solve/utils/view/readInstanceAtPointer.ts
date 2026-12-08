import type { InstanceId } from '../../../types/address';
import type { ProjectedField } from '../../types/projectedField';
import { selectProjectedChildren } from '../projection/utils/selectProjectedChildren';

/**
 * Read the lifetime at a pointer through the completed walk's results: the live occurrence's, else
 * that of the first occurrence in rank order that has one. Read after the walk, when every live
 * lifetime is published.
 * @param root - The projected tree of the Solve
 * @param bindings - The Solve's slot bindings, provisional entries included
 * @param pointer - Concrete data pointer
 * @returns The lifetime, or undefined when no occurrence at the pointer has one
 */
export function readInstanceAtPointer(
  root: ProjectedField,
  bindings: { get(slot: string): InstanceId | undefined },
  pointer: string,
): InstanceId | undefined {
  let first: InstanceId | undefined;
  const pending = [root];
  for (const field of pending) {
    if (field.pointer !== pointer) {
      pending.push(...selectProjectedChildren(field, pointer, field.children));
      continue;
    }
    const instance = field.source.instance ?? bindings.get(field.source.slot);
    if (instance === undefined) continue;
    if (field.isLive) return instance;
    first ??= instance;
  }
  return first;
}
