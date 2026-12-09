import type { BlueprintNode } from '../../../../../../blueprint';
import type { StoredChildKey, StoredRead } from './storedPortion';

/**
 * Decide whether any authored layout excludes a typed child address.
 * @param index - Derived target index for the form blueprint.
 * @param layouts - Possible templates at the parent address.
 * @param part - Literal property name or numeric position.
 * @returns Whether a derived declaration targets the child.
 */
export function excludesStoredChild(
  index: StoredRead['index'],
  layouts: readonly BlueprintNode[],
  part: StoredChildKey,
): boolean {
  return layouts.some((template) => {
    const children = index.getDerivedChildren(template);
    return (
      children.has(part) ||
      (typeof part === 'number' &&
        part >= (template.prefixItems?.length ?? 0) &&
        children.has(null))
    );
  });
}
