import { isArray } from '@winglet/common-utils/filter';

import type { Optional } from '@aileron/declare';

import {
  SCHEMA_KEYWORD_ALL_OF,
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
import { isSoleStaticContribution } from './mergeSingleStaticContribution/isSoleStaticContribution';
import { readSchemaObject } from '../../../utils/analyze/readSchemaObject';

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
  if (!isSoleStaticContribution(node, declarations, options)) return undefined;
  const source = readSchemaObject(declarations[0].schema);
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
