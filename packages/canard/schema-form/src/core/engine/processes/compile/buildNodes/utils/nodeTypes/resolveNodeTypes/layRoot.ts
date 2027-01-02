import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import { CONTAINER_KIND_MASK, SCALAR_KIND_MASK, TYPE_MASK, foldAllowedTypes } from '../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import type { PropertyDeclaration, SchemaTypeName } from '../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../types/analysis';
import type { VariantGroup } from './groupVariantTypes';
import { holdsBothContainers } from './holdsBothContainers';
import { listContainers } from './listContainers';

/**
 * Give the form itself its one node. Its value chooses between an object and a list where the declarations give both, so the node is of
 * both kinds. A field has a node for each instead (`layContainers`).
 * @param context - Keeps what each open alternative was found to ask.
 * @param declarations - Every contribution to the form.
 * @param groups - The nodes by the types of the declarations.
 * @returns The node of the containers that the form can show, with every other type that a declaration gives where no node has them; else
 *   the first one.
 */
export function layRoot(
  context: AnalysisContext,
  declarations: readonly PropertyDeclaration[],
  groups: readonly VariantGroup[],
): VariantGroup[] {
  const containers = listContainers(context, declarations).map(
    ({ type }) => type,
  );
  if (containers.length > 1 && !groups.some(holdsBothContainers))
    return [{ allowedTypes: [...containers, SCHEMA_TYPE_NULL], declarations }];
  const holder = groups.find(({ allowedTypes }) =>
    containers.every((type) => allowedTypes.includes(type)),
  );
  if (holder) return [holder];
  const staticTypes = groups[0].allowedTypes;
  if ((foldAllowedTypes(staticTypes) & CONTAINER_KIND_MASK) !== 0)
    return [{ allowedTypes: [...containers, SCHEMA_TYPE_NULL], declarations }];
  // The open branches give a value without children, and a branch with a condition gives the container.
  const scalars = declarations.flatMap(({ ownTypes = [] }) =>
    ownTypes.filter((type) => (TYPE_MASK[type] & SCALAR_KIND_MASK) !== 0),
  );
  const allowedTypes = [...new Set<SchemaTypeName>([...staticTypes, ...containers, ...scalars, SCHEMA_TYPE_NULL])];
  return [{ allowedTypes, staticTypes, declarations }];
}
