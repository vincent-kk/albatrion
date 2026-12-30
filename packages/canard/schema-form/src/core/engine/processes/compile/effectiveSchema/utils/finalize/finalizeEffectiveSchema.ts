import { isArray } from '@winglet/common-utils/filter';

import type { Optional } from '@aileron/declare';

import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';
import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import { ownedSchemaValues } from '../../../../../foundations/utils/cache/valueMemos';
import type {
  BlueprintNode,
  EffectiveSchema,
  SchemaTypeName,
} from '../../../../../structures/blueprint';
import type { EffectiveSchemaState } from '../../types/state';
import { freezeEffectiveSchema } from './freezeEffectiveSchema';
import { sameList } from '../../../../../foundations/utils/compute/sameList';
import { applyPatterns } from './finalizeEffectiveSchema/applyPatterns';

/**
 * Serialize accumulated hints without emitting an invalid empty type array.
 * @param state - Completed private accumulation state.
 * @param node - Static kind and shared schemaType identity.
 * @param preserveSelectedOrder - Preserve an explicit null position in the runtime intersection.
 * @returns A public frozen schema in a development-protected envelope; static type identity survives when not narrowed or in conflict. A conflict takes null away like a type without it, and an
 * empty type intersection is reported by `hasTypeConflict` instead of an enum. A virtual node's schema carries the internal type `virtual`.
 */
export const finalizeEffectiveSchema = (
  state: EffectiveSchemaState,
  node: BlueprintNode,
  preserveSelectedOrder: boolean,
): EffectiveSchema => {
  const schema = state.schema;
  if (state.patterns.length) applyPatterns(schema, state.patterns);
  let types: Optional<SchemaTypeName[]>;
  if (state.allowedTypes) {
    types = [];
    for (const type of state.allowedTypes)
      if (type !== SCHEMA_TYPE_NULL) types.push(type);
  }
  const staticTypes = isArray(node.schemaType)
    ? node.schemaType
    : [node.schemaType];
  const unchanged = types !== undefined && sameList(types, staticTypes);
  const orderedType =
    preserveSelectedOrder &&
    !state.hasConflictingType &&
    state.allowedTypes?.includes(SCHEMA_TYPE_NULL) &&
    state.allowedTypes.at(-1) !== SCHEMA_TYPE_NULL
      ? state.allowedTypes
      : undefined;
  schema.type =
    node.kind === NODE_TYPE_VIRTUAL
      ? NODE_TYPE_VIRTUAL
      : orderedType !== undefined
        ? orderedType
        : state.hasConflictingType || unchanged || types === undefined
          ? node.schemaType
          : types?.length === 0
            ? SCHEMA_TYPE_NULL
            : types;
  if (schema.type === types && types !== undefined)
    ownedSchemaValues.add(types);
  if (schema.type === orderedType && orderedType !== undefined)
    ownedSchemaValues.add(orderedType);
  if (state.hasConflictingType) {
    if (node.isNullable) schema.nullable = false;
  } else if (node.isNullable || state.allowedTypes?.includes(SCHEMA_TYPE_NULL))
    schema.nullable = state.allowedTypes?.includes(SCHEMA_TYPE_NULL) ?? node.isNullable;
  if (state.hasConflictingConst) {
    schema.enum = [];
    ownedSchemaValues.add(schema.enum);
  }
  return freezeEffectiveSchema({
    schema,
    hasTypeConflict: state.hasConflictingType,
    ...(state.typeConflictDeclaration !== undefined && {
      typeConflictDeclaration: state.typeConflictDeclaration,
    }),
  });
};
