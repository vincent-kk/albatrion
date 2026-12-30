import type { Optional } from '@aileron/declare';

import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { AnalysisContext } from '../../../../types/analysis';
import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../../../structures/blueprint';
import { listChildGates } from '../../children/populateNodeChildren/listChildGates';
import { orderGivers } from '../../children/populateNodeChildren/orderGivers';
import { describesRoot } from '../inferAllowedTypes/describesRoot';
import { inferStructureTypes } from '../inferStructureTypes';

/**
 * Find the container whose fields or rows a slot declares although the types that it has first leave them hidden: null alone, or what
 * only a piece with a condition states. What a load gives their names goes with the declaration and not with the slot, so the
 * slot has the node of the container.
 * @param context - Keeps what each open alternative was found to ask.
 * @param declarations - Every contribution to the slot. An alternative that takes null alone gives no children, whatever it states.
 * @returns The container with null, of the declaration that is the first to give children (`orderGivers`); undefined where nothing
 *   gives any, and for the value of the form itself.
 */
export function inferHiddenStructure(
  context: AnalysisContext,
  declarations: readonly PropertyDeclaration[],
): Optional<readonly SchemaTypeName[]> {
  const holders = new Map(declarations.map((each) => [each.fragmentId, each]));
  for (const declaration of orderGivers(context, holders, declarations)) {
    if (describesRoot(declaration.schemaPath)) continue;
    const kinds = inferStructureTypes(declaration.schema);
    if (!kinds) continue;
    const isList = kinds.includes(SCHEMA_TYPE_ARRAY);
    const container = isList ? SCHEMA_TYPE_ARRAY : SCHEMA_TYPE_OBJECT;
    if (listChildGates(context, holders, declaration, container)) return kinds;
  }
  return undefined;
}
