import { isArray } from '@winglet/common-utils/filter';

import {
  SCHEMA_KEYWORD_MAX_ITEMS,
  SCHEMA_KEYWORD_MAX_PROPERTIES,
  SCHEMA_KEYWORD_MIN_ITEMS,
  SCHEMA_KEYWORD_MIN_PROPERTIES,
  SCHEMA_KEYWORD_NULLABLE,
} from '@/schema-form/core/engine/processes/compile/effectiveSchema/constants/schemaKeywords';
import {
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
import type { PropertyDeclaration } from '../../../../../structures/blueprint';
import type { EffectiveSchemaOptions } from '../../types/options';
import type { EffectiveSchemaState } from '../../types/state';
import { mergeHintGroup } from '../merge/mergeHintGroup';
import { applyConstraintKeywords } from './applyConstraintKeywords';
import { applyControlHints } from './applyControlHints';
import { applyTypeContribution } from './applyTypeContribution';

/** Constraint names owned by keyword-specific intersection policies. */
const CONSTRAINT_KEYS = [
  SCHEMA_KEYWORD_ENUM,
  SCHEMA_KEYWORD_CONST,
  SCHEMA_KEYWORD_MULTIPLE_OF,
  SCHEMA_KEYWORD_MINIMUM,
  SCHEMA_KEYWORD_MAXIMUM,
  SCHEMA_KEYWORD_EXCLUSIVE_MINIMUM,
  SCHEMA_KEYWORD_EXCLUSIVE_MAXIMUM,
  SCHEMA_KEYWORD_MIN_LENGTH,
  SCHEMA_KEYWORD_MAX_LENGTH,
  SCHEMA_KEYWORD_MIN_ITEMS,
  SCHEMA_KEYWORD_MAX_ITEMS,
  SCHEMA_KEYWORD_MIN_PROPERTIES,
  SCHEMA_KEYWORD_MAX_PROPERTIES,
];

/**
 * Apply one contribution to fresh accumulation state, preserving source declarations.
 * @param state - Private result state to mutate.
 * @param declaration - Active authored schema and its diagnostic location.
 * @param options - Error and renderer atomicity policies.
 * @param hasStaticTypeAnchor - Whether analysis supplied the starting type restriction.
 * @returns Nothing; modifies only state and newly created group containers.
 */
export const applySchemaContribution = (
  state: EffectiveSchemaState,
  declaration: PropertyDeclaration,
  options: EffectiveSchemaOptions,
  hasStaticTypeAnchor: boolean,
): void => {
  const schema = declaration.schema;
  if (typeof schema === 'boolean') return;
  applyTypeContribution(state, declaration, options, hasStaticTypeAnchor);
  for (const key of Object.keys(schema)) {
    const value = schema[key];
    if (
      key === SCHEMA_KEYWORD_TYPE ||
      key === SCHEMA_KEYWORD_NULLABLE ||
      CONSTRAINT_KEYS.indexOf(key) !== -1
    )
      continue;
    // Grouped hints and accumulated constraints survive an undefined contribution.
    if (value === undefined) {
      if (
        key !== SCHEMA_GROUP.options &&
        key !== SCHEMA_GROUP.controls &&
        key !== SCHEMA_KEYWORD_READ_ONLY &&
        key !== SCHEMA_KEYWORD_REQUIRED &&
        key !== SCHEMA_KEYWORD_PATTERN &&
        key !== SCHEMA_KEYWORD_ALL_OF
      )
        delete state.schema[key];
      continue;
    }
    if (key === SCHEMA_GROUP.options)
      state.schema[key] = mergeHintGroup(
        state.schema[key],
        value,
        options.isAtomic,
      );
    else if (key === SCHEMA_GROUP.controls) {
      if (declaration.scope === DECLARATION_SCOPE_NODE) applyControlHints(state.schema, value);
    } else if (key === SCHEMA_KEYWORD_READ_ONLY)
      state.schema.readOnly = state.schema.readOnly === true || value === true;
    else if (key === SCHEMA_KEYWORD_REQUIRED && isArray(value)) {
      const earlier = isArray(state.schema.required)
        ? state.schema.required
        : [];
      const required = [...earlier];
      for (let index = 0, length = value.length; index < length; index++) {
        const entry = value[index];
        if (earlier.indexOf(entry) === -1 && value.indexOf(entry) === index)
          required.push(entry);
      }
      state.schema.required = required;
      ownedSchemaValues.add(state.schema.required);
    } else if (key === SCHEMA_KEYWORD_PATTERN && typeof value === 'string') {
      if (state.patterns.indexOf(value) === -1) state.patterns.push(value);
    } else if (key === SCHEMA_KEYWORD_ALL_OF && isArray(value)) {
      state.schema.allOf = [
        ...(isArray(state.schema.allOf) ? state.schema.allOf : []),
        ...value,
      ];
      ownedSchemaValues.add(state.schema.allOf);
    } else state.schema[key] = value;
  }
  applyConstraintKeywords(state, schema, declaration.schemaPath, options);
};
