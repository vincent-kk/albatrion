import type { MutableNode } from '../../../types/analysis';
import { createChildEntry } from '../../../utils/children/createChildEntry';

/**
 * Append host-owned property bindings for constructed templates in their existing order.
 * @param node - Writable host whose child entries receive the bindings
 * @param name - Authored property name shared by these kind templates
 * @param path - Escaped property occurrence at the current host
 * @param schemaPath - First input's authored position for shared templates
 * @param children - Constructed templates in the owner's DFS order
 * @returns Nothing; preserves template identity and copies binding memberships
 */
export const appendChildEntries = (
  node: MutableNode,
  name: string,
  path: string,
  schemaPath: string,
  children: MutableNode[],
): void => {
  if (children.length > 1) node.hasPropertyCandidates = true;
  for (const child of children)
    node.childEntries.push(
      createChildEntry(child, name, path, node.path, schemaPath),
    );
};
