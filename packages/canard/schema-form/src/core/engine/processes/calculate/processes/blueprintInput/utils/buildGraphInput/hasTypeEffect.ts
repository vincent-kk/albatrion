import {
  SCHEMA_TYPE_INTEGER,
  SCHEMA_TYPE_NUMBER,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { BlueprintSchema } from '../../../../../../structures/blueprint';
import type { SchemaTypeName } from '../../../../../../foundations/types/schemaType';

/**
 * Decide whether a contribution can change its target's kinds, which makes a gate that reads the target a gate
 * per target. It can when it authors `type`, or states kinds that the route's unconditional kinds do not already
 * cover (`integer` is covered by `number`); with no unconditional kinds any stated kinds count.
 * @param schema - The contribution's schema
 * @param ownTypes - Kinds the contribution states
 * @param typeAnchor - Kinds of the target's first unconditional conjunctive declaration, when it has one
 * @returns Whether the contribution has a type effect
 */
export function hasTypeEffect(
  schema: BlueprintSchema,
  ownTypes: readonly SchemaTypeName[] | undefined,
  typeAnchor: readonly SchemaTypeName[] | undefined,
): boolean {
  if (typeof schema !== 'object') return false;
  if (schema.type !== undefined) return true;
  return (
    ownTypes !== undefined &&
    (typeAnchor?.some(
      (type) =>
        !ownTypes.includes(type) &&
        (type !== SCHEMA_TYPE_INTEGER || !ownTypes.includes(SCHEMA_TYPE_NUMBER)),
    ) ??
      true)
  );
}
