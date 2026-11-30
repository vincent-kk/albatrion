import type { MutableNode, SchemaInput } from '../../../types/analysis';
import { createChildEntry } from './createChildEntry';

/**
 * Append host-owned property bindings for constructed templates in their existing order.
 * Each binding carries the gates entering through its edge (see `createChildEntry`), so an
 * edge that reaches a template through recursion carries its own host's gates instead of
 * the first visit's.
 * @param node - Writable host whose child entries receive the bindings
 * @param name - Authored property name shared by these kind templates
 * @param path - Escaped property occurrence at the current host
 * @param schemaPath - First input's authored position for shared templates
 * @param children - Constructed templates in the owner's DFS order
 * @param inputs - Construction inputs that produced or reused these templates
 * @param declarationInputs - Declaration id to the index of the input it was collected from
 * @returns Nothing; preserves template identity and copies binding memberships
 */
export const appendChildEntries = (
  node: MutableNode,
  name: string,
  path: string,
  schemaPath: string,
  children: MutableNode[],
  inputs: readonly SchemaInput[],
  declarationInputs: ReadonlyMap<number, number>,
): void => {
  if (children.length > 1) node.hasPropertyCandidates = true;
  for (const child of children)
    node.childEntries.push(
      createChildEntry(
        child,
        name,
        path,
        node.path,
        schemaPath,
        inputs,
        declarationInputs,
      ),
    );
};
