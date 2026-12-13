// Frozen from 5d8267fd8 for the independent Solve oracle.
import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../../../../../blueprint/index';
import type {
  BoundDeclaration,
  GateFrame,
} from '../../../../../../types/boundDeclaration';

/**
 * Attach an occurrence frame and its unconditional type restriction to a declaration.
 * @param declaration - Immutable authored declaration, including non-enumerable selection facts
 * @param gateFrame - Concrete position and its enclosing frames
 * @param typeAnchor - Unconditional restriction of this route, if present
 * @returns The declaration facts needed by this occurrence's selection and evaluations
 */
export function bindOwnDeclaration(
  declaration: PropertyDeclaration,
  gateFrame: GateFrame,
  typeAnchor: readonly SchemaTypeName[] | undefined,
): BoundDeclaration {
  return {
    id: declaration.id,
    name: declaration.name,
    path: declaration.path,
    schemaPath: declaration.schemaPath,
    schema: declaration.schema,
    fragmentId: declaration.fragmentId,
    role: declaration.role,
    scope: declaration.scope,
    isValidationOnly: declaration.isValidationOnly,
    ...(declaration.isAdmissionOnly && { isAdmissionOnly: true }),
    context: declaration.context,
    gates: declaration.gates,
    ...(declaration.childActiveGates && {
      childActiveGates: declaration.childActiveGates,
    }),
    order: declaration.order,
    isInherited: declaration.isInherited,
    hostPath: declaration.hostPath,
    ownTypes: declaration.ownTypes,
    ...(declaration.strategyVote !== undefined && {
      strategyVote: declaration.strategyVote,
    }),
    ...(declaration.isDeclaredInFragment && { isDeclaredInFragment: true }),
    ...(typeAnchor !== undefined && { typeAnchor }),
    gateFrame,
  };
}
