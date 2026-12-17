import { isArray } from '@winglet/common-utils/filter';

import type { Optional } from '@aileron/declare';

import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';
import {
  EFFECTIVE_SCHEMA_MODE_STATIC,
} from '@/schema-form/core/engine/processes/compile/constants/effectiveSchemaMode';
import {
  SCHEMA_KEYWORD_MAX_ITEMS,
  SCHEMA_KEYWORD_MAX_PROPERTIES,
  SCHEMA_KEYWORD_MIN_ITEMS,
  SCHEMA_KEYWORD_MIN_PROPERTIES,
  SCHEMA_KEYWORD_NULLABLE,
} from '@/schema-form/core/engine/processes/compile/effectiveSchema/constants/schemaKeywords';
import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
  DECLARATION_SCOPE_NODE,
} from '@/schema-form/core/engine/foundations/constants/declaration';
import {
  SCHEMA_KEYWORD_ALL_OF,
  SCHEMA_KEYWORD_CONST,
  SCHEMA_KEYWORD_ENUM,
  SCHEMA_KEYWORD_EXCLUSIVE_MAXIMUM,
  SCHEMA_KEYWORD_EXCLUSIVE_MINIMUM,
  SCHEMA_KEYWORD_MAX_LENGTH,
  SCHEMA_KEYWORD_MAXIMUM,
  SCHEMA_KEYWORD_MIN_LENGTH,
  SCHEMA_KEYWORD_MINIMUM,
  SCHEMA_KEYWORD_MULTIPLE_OF,
  SCHEMA_KEYWORD_PATTERN,
  SCHEMA_KEYWORD_READ_ONLY,
  SCHEMA_KEYWORD_REQUIRED,
  SCHEMA_KEYWORD_TYPE,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import { SCHEMA_GROUP } from '../../../../../foundations/constants/schemaGroup';
import { ownedSchemaValues } from '../../../../../foundations/utils/cache/valueMemos';
import type {
  BlueprintNode,
  EffectiveSchema,
  PropertyDeclaration,
} from '../../../../../structures/blueprint';
import type { EffectiveSchemaOptions } from '../../types/options';
import type { EffectiveSchemaFields } from '../../types/state';
import { applyControlHints } from '../apply/applyControlHints';
import { freezeEffectiveSchema } from '../finalize/freezeEffectiveSchema';

/**
 * Build hints only after a sole static contribution proves intersection unnecessary.
 * @param node - Validated scalar anchor and complete declaration set.
 * @param declarations - Static contributions selected in authored order.
 * @param options - Static mode and unchanged diagnostic/atomic policies.
 * @returns Frozen hints with HEAD's key order, or undefined for the ordered fold.
 */
export const mergeSingleStaticContribution = (
  node: BlueprintNode,
  declarations: readonly PropertyDeclaration[],
  options: EffectiveSchemaOptions,
): Optional<EffectiveSchema> => {
  if (
    options.mode !== EFFECTIVE_SCHEMA_MODE_STATIC ||
    options.isAtomic !== undefined ||
    options.collect !== undefined ||
    node.isNullable ||
    node.kind === NODE_TYPE_VIRTUAL ||
    node.declarations.length !== 1 ||
    declarations.length !== 1
  )
    return undefined;
  const declaration = declarations[0];
  const source = declaration.schema;
  if (
    declaration !== node.declarations[0] ||
    declaration.gates.length !== 0 ||
    declaration.context !== DECLARATION_CONTEXT_CONJUNCTION ||
    declaration.role !== DECLARATION_ROLE_DECLARATION ||
    declaration.scope !== DECLARATION_SCOPE_NODE ||
    declaration.isValidationOnly ||
    typeof source === 'boolean' ||
    typeof source.type !== 'string' ||
    source.type !== node.schemaType ||
    SCHEMA_KEYWORD_NULLABLE in source ||
    SCHEMA_KEYWORD_PATTERN in source ||
    SCHEMA_GROUP.options in source ||
    SCHEMA_KEYWORD_ENUM in source ||
    SCHEMA_KEYWORD_CONST in source ||
    SCHEMA_KEYWORD_MULTIPLE_OF in source ||
    SCHEMA_KEYWORD_MINIMUM in source ||
    SCHEMA_KEYWORD_MAXIMUM in source ||
    SCHEMA_KEYWORD_EXCLUSIVE_MINIMUM in source ||
    SCHEMA_KEYWORD_EXCLUSIVE_MAXIMUM in source ||
    SCHEMA_KEYWORD_MIN_LENGTH in source ||
    SCHEMA_KEYWORD_MAX_LENGTH in source ||
    SCHEMA_KEYWORD_MIN_ITEMS in source ||
    SCHEMA_KEYWORD_MAX_ITEMS in source ||
    SCHEMA_KEYWORD_MIN_PROPERTIES in source ||
    SCHEMA_KEYWORD_MAX_PROPERTIES in source
  )
    return undefined;
  const schema: EffectiveSchemaFields = {};
  const keys = Object.keys(source);
  for (let index = 0; index < keys.length; index++) {
    const key = keys[index];
    const value = source[key];
    if (value === undefined || key === SCHEMA_KEYWORD_TYPE) continue;
    if (key === SCHEMA_GROUP.controls) {
      applyControlHints(schema, value);
    } else if (key === SCHEMA_KEYWORD_READ_ONLY) schema.readOnly = value === true;
    else if (key === SCHEMA_KEYWORD_REQUIRED && isArray(value)) {
      const required: unknown[] = [];
      for (let item = 0; item < value.length; item++)
        if (item in value && value.indexOf(value[item]) === item)
          required.push(value[item]);
      schema.required = required;
      ownedSchemaValues.add(required);
    } else if (key === SCHEMA_KEYWORD_ALL_OF && isArray(value)) {
      schema.allOf = [...value];
      ownedSchemaValues.add(schema.allOf);
    } else schema[key] = value;
  }
  schema.type = node.schemaType;
  return freezeEffectiveSchema({ schema, hasTypeConflict: false });
};
