import type { BlueprintNode } from '../../../../../blueprint';
import type { FieldPath } from '../../../../types/address';

/**
 * Decide a child's required mark from its parent's requirement names.
 * @param template - The child's blueprint occurrence; a virtual group is never required
 * @param name - The child's token under its parent, absent at the root
 * @param requiredNames - Names the parent's effective schema requires, absent when it states none
 * @returns Whether the child carries the required mark
 */
export function isRequiredChild(
  template: BlueprintNode,
  name: FieldPath[number] | undefined,
  requiredNames: readonly unknown[] | undefined,
): boolean {
  return template.kind !== 'virtual' && name !== undefined && requiredNames?.includes(name) === true;
}
