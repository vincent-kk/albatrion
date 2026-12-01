import type {
  BlueprintChildEntry,
  BlueprintNode,
  PropertyDeclaration,
} from '../../types/node';

/**
 * Bind one template to a named or positional edge, keeping its relative gates.
 * @param child - Template the edge reaches, possibly shared with other edges
 * @param name - Named or positional address segment of the edge
 * @param path - Edge address in the host's coordinates
 * @param hostPath - Host template path
 * @param schemaPath - Authored position replacing the template's own declaration location
 * @returns Frozen-in-development edge and binding declarations
 */
export const createChildEntry = (
  child: BlueprintNode,
  name: string,
  path: string,
  hostPath: string,
  schemaPath: string,
): BlueprintChildEntry => {
  const declarations: PropertyDeclaration[] = [];
  for (let index = 0; index < child.declarations.length; index++) {
    const declaration = child.declarations[index];
    const binding = {
      ...declaration,
      order: [...declaration.order],
      name,
      path,
      hostPath,
      schemaPath:
        declaration.schemaPath === child.schemaPath
          ? schemaPath
          : declaration.schemaPath,
      gates: [...declaration.gates],
    };
    if (declaration.ownTypes !== undefined)
      Object.defineProperty(binding, 'ownTypes', {
        value: declaration.ownTypes,
      });
    if (process.env.NODE_ENV !== 'production') {
      Object.freeze(binding.order);
      Object.freeze(binding.gates);
      Object.freeze(binding);
    }
    declarations.push(binding);
  }
  const entry = { name, node: child, hostPath, declarations };
  if (process.env.NODE_ENV !== 'production') {
    Object.freeze(declarations);
    Object.freeze(entry);
  }
  return entry;
};
