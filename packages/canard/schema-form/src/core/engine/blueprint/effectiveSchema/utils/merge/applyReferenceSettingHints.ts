import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { ownedSchemaValues } from '../../../../utils/cache/valueMemos';
import type { PropertyDeclaration } from '../../../types/node';
import type { EffectiveSchemaFields } from '../../types/state';

/** Record of authored hints with arbitrary consumer-owned values. */
type Schema = Record<string, unknown>;

/** Schema attributes governed by structure, conjunction, or a separate rule. */
const structural = new Set([
  '$ref', '$defs', 'definitions', '$schema', '$id', 'id', 'type', 'nullable',
  'properties', 'items', 'prefixItems', 'additionalItems', 'allOf', 'anyOf',
  'oneOf', 'if', 'then', 'else', 'required', 'readOnly', 'pattern',
  'multipleOf', 'enum', 'const', 'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'minLength', 'maxLength',
  'minItems', 'maxItems', 'minProperties', 'maxProperties',
]);

/** Control attributes governed by accumulation or a separate rule. */
const excludedControls = new Set<string>();
/** Groups merged independently from their enclosing schema. */
const hintGroups = new Set(['controls', 'options', 'presentation']);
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
  for (const group of ['controls', 'options', 'presentation'] as const) {
    const original = current[group];
    const changed = isPlainObject<Schema>(original) ? { ...original } : {};
    const sources = (declarations: readonly PropertyDeclaration[]) => declarations.flatMap(({ schema, scope }) => {
      if (typeof schema !== 'object' || !isPlainObject<Schema>(schema[group])) return [];
      if (group !== 'controls') return [schema[group]];
      return scope === 'node' && hasOwnProperty(schema[group], 'default') ? [{ default: schema[group].default }] : [];
    });
    const excluded = group === 'controls' ? excludedControls : group === 'options' ? excludedOptions : excludedPresentation;
    if (applyChangedKeys(changed, sources(authored), sources(ordered), excluded, undefined, group === 'options')) {
      if (group === 'controls' && !Object.keys(changed).length) delete current.controls;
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
