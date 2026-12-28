import type {
  AnalysisContext,
  MutableNode,
  SchemaInput,
} from '../../../types/analysis';
import { createChildEntry } from '../../../../../structures/blueprint';
import { readBoundRanks } from './readBoundRanks';

/**
 * Append host-owned property bindings for constructed templates in their existing order.
 * @param context - Construction state that keeps the ranks every template was built with
 * @param node - Writable host whose child entries receive the bindings
 * @param name - Authored property name shared by these kind templates
 * @param path - Escaped property occurrence at the current host
 * @param inputs - The host's inputs for the name; the first one gives a shared template its authored position here
 * @param children - Constructed templates in the owner's DFS order
 * @returns Nothing; preserves template identity and copies binding memberships
 */
export const appendChildEntries = (
  context: AnalysisContext,
  node: MutableNode,
  name: string,
  path: string,
  inputs: readonly SchemaInput[],
  children: MutableNode[],
): void => {
  if (children.length > 1) node.hasPropertyCandidates = true;
  const ranks = readBoundRanks(context, children, inputs);
  for (const child of children)
    node.childEntries.push(
      createChildEntry(child, name, path, inputs[0].schemaPath, ranks),
    );
};
