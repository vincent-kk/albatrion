import type { SchemaInput } from '../../../types/analysis';
import type {
  BlueprintChildEntry,
  BlueprintNode,
  PropertyDeclaration,
} from '../../../types/node';
import { bindEdgeGates } from './bindEdgeGates';

/**
 * Bind a child template to one property or virtual edge in the host's coordinates.
 * The bindings carry the gates entering through the edge (see `bindEdgeGates`), so an edge
 * that reaches a template through recursion carries its own host's gates.
 * @param child - Template the edge reaches, possibly shared with other edges
 * @param name - Property or virtual group name of the edge
 * @param path - Edge address in the host's coordinates
 * @param hostPath - Host template path
 * @param schemaPath - Authored position replacing the template's own declaration location
 * @param inputs - Construction inputs of this edge, in the order the template's key lists them
 * @param declarationInputs - Template declaration id to the index of the input it was collected from
 * @returns Frozen-in-development entry; throws as `bindEdgeGates` does
 */
export const createChildEntry = (
  child: BlueprintNode,
  name: string,
  path: string,
  hostPath: string,
  schemaPath: string,
  inputs: readonly SchemaInput[],
  declarationInputs: ReadonlyMap<number, number>,
): BlueprintChildEntry => {
  const { gates, templateGates } = bindEdgeGates(
    child,
    path,
    inputs,
    declarationInputs,
  );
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
      gates: gates[index],
    };
    if (process.env.NODE_ENV !== 'production') {
      Object.freeze(binding.order);
      Object.freeze(binding.gates);
      Object.freeze(binding);
    }
    declarations.push(binding);
  }
  const entry = { name, node: child, hostPath, declarations, templateGates };
  if (process.env.NODE_ENV !== 'production') {
    Object.freeze(declarations);
    Object.freeze(entry);
  }
  return entry;
};
