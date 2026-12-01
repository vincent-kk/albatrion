import { readAllowedTypes } from '../../../../blueprint';
import type { BlueprintNode, SchemaTypeName } from '../../../../blueprint';
import type { BoundDeclaration } from '../../types/boundDeclaration';
import { readStructuralTypes } from './readStructuralTypes';

/**
 * Read the type of an address independently of which declaration is selected.
 * @param templates - All structural routes to the address
 * @param declarations - All authored declarations bound at the address
 * @returns The explicit base types, or the structural kind when no base types exist
 */
export function readStaticAddressTypes(
  templates: readonly BlueprintNode[],
  declarations: readonly BoundDeclaration[],
): readonly SchemaTypeName[] {
  const base = declarations.find(
    ({ context, controlHost, scope, role, gates }) =>
      controlHost === undefined &&
      scope === 'node' &&
      role === 'declaration' &&
      context === 'conjunction' &&
      gates.every(
        ({ kind, hostEdges }) => kind === 'active' && hostEdges.length === 0,
      ),
  );
  return (
    (base && readAllowedTypes(base.schema, base.schemaPath)) ??
    readStructuralTypes(templates)
  );
}
