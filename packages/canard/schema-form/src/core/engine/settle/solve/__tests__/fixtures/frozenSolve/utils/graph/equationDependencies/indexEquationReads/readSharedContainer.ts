// Frozen from 5d8267fd8 for the independent Solve oracle.
import {
  JSONPointer,
  isDescendantPath,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

/**
 * Find the deepest strict common container of all gate targets.
 * @param targets - Canonical target pointers of one gate
 * @returns The shared container pointer, or undefined when none exists
 */
export function readSharedContainer(
  targets: ReadonlySet<string>,
): string | undefined {
  let container: string | undefined;
  for (const target of targets) {
    container ??= target;
    while (!isDescendantPath(target, container)) {
      if (container.length === 0) return undefined;
      container = resolvePointer(container, JSONPointer.Parent);
    }
  }
  return container;
}
