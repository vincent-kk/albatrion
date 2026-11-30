import type { BlueprintNode } from '../../../../blueprint';
import type { FieldPath } from '../../../types/address';

/** Whether a template declares named children. */
const declaresNames = (node: BlueprintNode) => node.childEntries.length > 0;

/** Whether a template declares array positions. */
const declaresPositions = (node: BlueprintNode) =>
  node.item !== undefined || node.prefixItems !== undefined;

/**
 * Tell whether a field's selected container kind reads its own part of the shared source.
 * @param template - Alternative selected at the address
 * @param path - Address of the field; a named child shares its source with every alternative of its name
 * @param host - Template of the containing object, when the field is a named child
 * @returns Whether the alternatives at the address declare named children and positions together;
 * otherwise the container is read as the last raw write left it
 */
export const readsSelectedContainer = (
  template: BlueprintNode,
  path: FieldPath,
  host?: BlueprintNode,
): boolean => {
  const name = path.at(-1);
  if (!host?.hasPropertyCandidates || typeof name !== 'string')
    return declaresNames(template) && declaresPositions(template);
  const alternatives = host.childEntries.filter((entry) => entry.name === name);
  return (
    alternatives.some(({ node }) => declaresNames(node)) &&
    alternatives.some(({ node }) => declaresPositions(node))
  );
};
