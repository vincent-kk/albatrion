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
import { describesRoot } from '../inferAllowedTypes/describesRoot';
import { inferStructureTypes } from '../inferStructureTypes';

/**
 * Find the container whose fields or rows a slot declares although every type it has is null alone. None of them shows, but
 * what a load gives their names goes with the declaration and not with the slot, so the slot has the node of the container.
 * @param context - Keeps what each open alternative was found to ask.
 * @param declarations - Every contribution to the slot. An alternative that takes null alone gives no children, whatever it states.
 * @returns The container with null; undefined where nothing gives children, and for the value of the form itself.
 */
export function inferHiddenStructure(
  context: AnalysisContext,
  declarations: readonly PropertyDeclaration[],
): Optional<readonly SchemaTypeName[]> {
  for (const declaration of declarations) {
    if (describesRoot(declaration.schemaPath)) continue;
    const kinds = inferStructureTypes(declaration.schema);
    if (!kinds) continue;
    const isList = kinds.includes(SCHEMA_TYPE_ARRAY);
    const container = isList ? SCHEMA_TYPE_ARRAY : SCHEMA_TYPE_OBJECT;
    if (listChildGates(context, declaration, container)) return kinds;
  }
  return undefined;
}
