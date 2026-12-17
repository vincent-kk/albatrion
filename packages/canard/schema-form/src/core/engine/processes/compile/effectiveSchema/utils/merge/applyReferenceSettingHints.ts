import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import {
  SCHEMA_KEYWORD_SCHEMA,
} from '@/schema-form/core/engine/processes/compile/constants/schemaKeywords';
import {
  SCHEMA_KEYWORD_MAX_ITEMS,
  SCHEMA_KEYWORD_MAX_PROPERTIES,
  SCHEMA_KEYWORD_MIN_ITEMS,
  SCHEMA_KEYWORD_MIN_PROPERTIES,
  SCHEMA_KEYWORD_NULLABLE,
} from '@/schema-form/core/engine/processes/compile/effectiveSchema/constants/schemaKeywords';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import {
  DECLARATION_SCOPE_NODE,
} from '@/schema-form/core/engine/foundations/constants/declaration';
import { SCHEMA_GROUP } from '@/schema-form/core/engine/foundations/constants/schemaGroup';
import {
  SCHEMA_KEYWORD_ADDITIONAL_ITEMS,
  SCHEMA_KEYWORD_ALL_OF,
  SCHEMA_KEYWORD_ANY_OF,
  SCHEMA_KEYWORD_CONST,
  SCHEMA_KEYWORD_ELSE,
  SCHEMA_KEYWORD_ENUM,
  SCHEMA_KEYWORD_EXCLUSIVE_MAXIMUM,
  SCHEMA_KEYWORD_EXCLUSIVE_MINIMUM,
  SCHEMA_KEYWORD_ID,
  SCHEMA_KEYWORD_IF,
  SCHEMA_KEYWORD_ITEMS,
  SCHEMA_KEYWORD_LEGACY_ID,
  SCHEMA_KEYWORD_MAX_LENGTH,
  SCHEMA_KEYWORD_MAXIMUM,
  SCHEMA_KEYWORD_MIN_LENGTH,
  SCHEMA_KEYWORD_MINIMUM,
  SCHEMA_KEYWORD_MULTIPLE_OF,
  SCHEMA_KEYWORD_ONE_OF,
  SCHEMA_KEYWORD_PATTERN,
  SCHEMA_KEYWORD_PREFIX_ITEMS,
  SCHEMA_KEYWORD_PROPERTIES,
  SCHEMA_KEYWORD_READ_ONLY,
  SCHEMA_KEYWORD_REFERENCE,
  SCHEMA_KEYWORD_REQUIRED,
  SCHEMA_KEYWORD_THEN,
  SCHEMA_KEYWORD_TYPE,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import { ownedSchemaValues } from '../../../../../foundations/utils/cache/valueMemos';
import type { PropertyDeclaration } from '../../../../../structures/blueprint';
import type { EffectiveSchemaFields } from '../../types/state';

/** Record of authored hints with arbitrary consumer-owned values. */
type Schema = Record<string, unknown>;

/** Schema attributes governed by structure, conjunction, or a separate rule. */
const structural = new Set([
  SCHEMA_KEYWORD_REFERENCE,
  '$defs',
  'definitions',
  SCHEMA_KEYWORD_SCHEMA,
  SCHEMA_KEYWORD_ID,
  SCHEMA_KEYWORD_LEGACY_ID,
  SCHEMA_KEYWORD_TYPE,
  SCHEMA_KEYWORD_NULLABLE,
  SCHEMA_KEYWORD_PROPERTIES,
  SCHEMA_KEYWORD_ITEMS,
  SCHEMA_KEYWORD_PREFIX_ITEMS,
  SCHEMA_KEYWORD_ADDITIONAL_ITEMS,
  SCHEMA_KEYWORD_ALL_OF,
  SCHEMA_KEYWORD_ANY_OF,
  SCHEMA_KEYWORD_ONE_OF,
  SCHEMA_KEYWORD_IF,
  SCHEMA_KEYWORD_THEN,
  SCHEMA_KEYWORD_ELSE,
  SCHEMA_KEYWORD_REQUIRED,
  SCHEMA_KEYWORD_READ_ONLY,
  SCHEMA_KEYWORD_PATTERN,
  SCHEMA_KEYWORD_MULTIPLE_OF,
  SCHEMA_KEYWORD_ENUM,
  SCHEMA_KEYWORD_CONST,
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
]);

/** Control attributes governed by accumulation or a separate rule. */
const excludedControls = new Set<string>();
/** Groups merged independently from their enclosing schema. */
const hintGroups = new Set([SCHEMA_GROUP.controls, SCHEMA_GROUP.options, SCHEMA_GROUP.presentation]);
/** Options governed by independent rules. */
const excludedOptions = new Set(['terminal', 'virtual']);
/** Presentation keys have no competing reduction. */
const excludedPresentation = new Set<string>();

/**
 * Apply changes in callback metadata suppliers using the single-valued order.
 * @param current - Callback metadata reduced in ordinary declaration order.
 * @param authored - Selected declarations in ordinary order.
 * @param ordered - Those declarations in single-valued setting order.
 * @returns Nothing; updates only the owned result.
 */
export function applyReferenceSettingHints(
  current: EffectiveSchemaFields,
  authored: readonly PropertyDeclaration[],
  ordered: readonly PropertyDeclaration[],
): void {
  const before = authored.flatMap(declaration => typeof declaration.schema === 'object' ? [declaration.schema] : []);
  const after = ordered.flatMap(declaration => typeof declaration.schema === 'object' ? [declaration.schema] : []);
  applyChangedKeys(current, before, after, structural, hintGroups);
  for (const group of [SCHEMA_GROUP.controls, SCHEMA_GROUP.options, SCHEMA_GROUP.presentation] as const) {
    const original = current[group];
    const changed = isPlainObject<Schema>(original) ? { ...original } : {};
    const sources = (declarations: readonly PropertyDeclaration[]) => declarations.flatMap(({ schema, scope }) => {
      if (typeof schema !== 'object' || !isPlainObject<Schema>(schema[group])) return [];
      if (group !== SCHEMA_GROUP.controls) return [schema[group]];
      return scope === DECLARATION_SCOPE_NODE && hasOwnProperty(schema[group], CONTROL_KEY.default) ? [{ default: schema[group].default }] : [];
    });
    const excluded = group === SCHEMA_GROUP.controls ? excludedControls : group === SCHEMA_GROUP.options ? excludedOptions : excludedPresentation;
    if (applyChangedKeys(changed, sources(authored), sources(ordered), excluded, undefined, group === SCHEMA_GROUP.options)) {
      if (group === SCHEMA_GROUP.controls && !Object.keys(changed).length) delete current.controls;
      else {
        ownedSchemaValues.add(changed);
        Object.assign(current, { [group]: changed });
      }
    }
  }
}

/**
 * Apply keys for which the ordered last supplier differs from the ordinary one.
 * @param target - Owned metadata to update.
 * @param before - Records in ordinary order.
 * @param after - Records in single-value order.
 * @param excluded - Keys reduced by independent rules.
 * @param groups - Nested hint records handled separately.
 * @param keepUndefined - Whether an authored undefined remains present.
 * @returns Whether any key changed its supplier.
 */
function applyChangedKeys(
  target: Schema, before: readonly Schema[], after: readonly Schema[],
  excluded: ReadonlySet<string>, groups?: ReadonlySet<string>, keepUndefined = false,
): boolean {
  const winners = new Map<string, Schema>();
  for (const schema of before)
    for (const key of Object.keys(schema))
      if (!excluded.has(key) && !groups?.has(key)) winners.set(key, schema);
  let changed = false;
  for (let index = after.length - 1; index >= 0; index--) {
    const schema = after[index];
    for (const key of Object.keys(schema)) {
      const previous = winners.get(key);
      if (!previous) continue;
      winners.delete(key);
      if (!Object.is(schema[key], previous[key])) {
        if (schema[key] === undefined && !keepUndefined) delete target[key];
        else target[key] = schema[key];
        changed = true;
      }
    }
  }
  return changed;
}
