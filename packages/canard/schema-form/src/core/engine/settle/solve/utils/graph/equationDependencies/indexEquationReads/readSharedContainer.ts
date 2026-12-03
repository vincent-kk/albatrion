import { isDescendantPath } from '@/schema-form/helpers/jsonPointer';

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
      const separator = container.lastIndexOf('/');
      if (separator < 0) return undefined;
      container = container.slice(0, separator);
    }
  }
  return container;
}
