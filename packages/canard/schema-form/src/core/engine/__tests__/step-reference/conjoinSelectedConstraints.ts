import { lcm } from '@winglet/common-utils/math';

import { isRecord } from './isRecord';
import { same } from './same';
import type { Schema } from './types';

/** Bounds take the stricter number when selected declarations overlap. */
const bounds = [
  ['minimum', Math.max],
  ['maximum', Math.min],
  ['exclusiveMinimum', Math.max],
  ['exclusiveMaximum', Math.min],
  ['minLength', Math.max],
  ['maxLength', Math.min],
  ['minItems', Math.max],
  ['maxItems', Math.min],
  ['minProperties', Math.max],
  ['maxProperties', Math.min],
] as const;

/** Legacy exclusivity travels with the bound declared alongside it. */
const legacyBounds = [
  ['exclusiveMinimum', 'minimum'],
  ['exclusiveMaximum', 'maximum'],
] as const;

/**
 * State the selected conjunction on the callback's merged metadata.
 * @param metadata - Per-key metadata supplied by the selected declarations.
 * @param contributions - Selected authored schemas in declaration order.
 * @returns The callback schema with its constraint clauses and bounds.
 */
export function conjoinSelectedConstraints(
  metadata: Schema,
  contributions: readonly Schema[],
): Schema {
  const schema = { ...metadata };
  const clauses: unknown[] = [];
  const required: unknown[] = [];
  const patterns: string[] = [];
  const selectedBounds = new Map<string, number>();
  let hasClauses = false;
  let hasRequired = false;
  let readOnly: boolean | undefined;
  let constant: unknown;
  let hasConstConflict = false;
  let multiple: number | undefined;
  let enumeration: unknown[] | undefined;

  for (const declaration of contributions) {
    if (Array.isArray(declaration.allOf)) {
      hasClauses = true;
      clauses.push(...declaration.allOf);
    }
    for (const [exclusive, inclusive] of legacyBounds) {
      if (typeof declaration[exclusive] !== 'boolean') continue;
      hasClauses = true;
      clauses.push({
        [exclusive]: declaration[exclusive],
        ...(declaration[inclusive] !== undefined && {
          [inclusive]: declaration[inclusive],
        }),
      });
    }
    for (const [key, intersect] of bounds) {
      const next = declaration[key];
      if (typeof next !== 'number') continue;
      const prior = selectedBounds.get(key);
      selectedBounds.set(
        key,
        prior === undefined ? next : intersect(prior, next),
      );
    }
    const nextMultiple = declaration.multipleOf;
    if (typeof nextMultiple === 'number' && Number.isFinite(nextMultiple))
      multiple =
        multiple === undefined ? nextMultiple : lcm(multiple, nextMultiple);

    const values = declaration.enum;
    if (Array.isArray(values))
      enumeration =
        enumeration === undefined
          ? values
          : enumeration.filter((value) =>
              values.some((candidate) => same(value, candidate)),
            );
    if (declaration.const !== undefined) {
      if (constant !== undefined && !same(constant, declaration.const))
        hasConstConflict = true;
      constant = declaration.const;
    }
    if (Array.isArray(declaration.required)) {
      hasRequired = true;
      for (const key of declaration.required)
        if (!required.includes(key)) required.push(key);
    }
    if (declaration.readOnly !== undefined)
      readOnly = readOnly === true || declaration.readOnly === true;
    if (
      typeof declaration.pattern === 'string' &&
      !patterns.includes(declaration.pattern)
    )
      patterns.push(declaration.pattern);
  }

  for (const [key] of bounds) {
    const value = selectedBounds.get(key);
    if (value === undefined) delete schema[key];
    else schema[key] = value;
  }
  if (multiple !== undefined) schema.multipleOf = multiple;
  if (hasConstConflict) {
    delete schema.const;
    schema.enum = [];
  } else {
    if (constant !== undefined) schema.const = constant;
    if (enumeration !== undefined) schema.enum = enumeration;
  }
  if (hasRequired) schema.required = required;
  if (readOnly !== undefined) schema.readOnly = readOnly;
  const [pattern, ...additionalPatterns] = patterns;
  if (pattern !== undefined) schema.pattern = pattern;
  if (hasClauses || additionalPatterns.length > 0)
    schema.allOf = [
      ...clauses,
      ...additionalPatterns.map((pattern) => ({ pattern })),
    ];
  return schema;
}

/** Schema attributes governed by structure, conjunction, or a separate rule. */
const structural = new Set([
  '$ref', '$defs', 'definitions', '$schema', '$id', 'id', 'type', 'nullable',
  'properties', 'items', 'prefixItems', 'additionalItems', 'allOf', 'anyOf',
  'oneOf', 'if', 'then', 'else', 'required', 'readOnly', 'pattern',
  'multipleOf', 'enum', 'const', ...bounds.map(([name]) => name),
]);

/** Control attributes governed by accumulation or a separate rule. */
const combinedControls = new Set([
  'active', 'discriminator', 'visible', 'disabled', 'readOnly',
  'watch', 'fields', 'injectTo', 'resetInteraction',
]);

/** Options that follow voting or structural rules. */
const combinedOptions = new Set(['terminal', 'virtual']);

/**
 * Check whether a declaration can contribute a single-valued setting at this field.
 * @param schema - Authored contribution before its selection guard is bound.
 * @returns Whether setting precedence can affect a facet or callback metadata.
 */
export function suppliesReferenceMetadata(schema: Schema): boolean {
  return Object.getOwnPropertyNames(schema).some(key => {
    if (structural.has(key)) return false;
    const value = schema[key];
    if (key === 'controls' || key === 'options') {
      const combined = key === 'controls' ? combinedControls : combinedOptions;
      return isRecord(value) && Object.getOwnPropertyNames(value).some(name => !combined.has(name));
    }
    return true;
  });
}

/**
 * Apply changes in callback metadata suppliers using the single-valued order.
 * @param current - Callback metadata reduced in ordinary declaration order.
 * @param authored - Selected declarations in ordinary order.
 * @param ordered - Those declarations in single-valued setting order.
 * @returns Callback metadata with eligible changed suppliers applied.
 */
export function applyReferenceMetadata(
  current: Schema, authored: readonly Schema[], ordered: readonly Schema[],
): Schema {
  const result = { ...current };
  applyChangedKeys(result, authored, ordered, structural, new Set(['controls', 'options', 'presentation']));
  for (const group of ['controls', 'options', 'presentation'] as const) {
    const original = isRecord(current[group]) ? current[group] : {};
    const before = authored.flatMap(schema => isRecord(schema[group]) ? [schema[group]] : []);
    const after = ordered.flatMap(schema => isRecord(schema[group]) ? [schema[group]] : []);
    const excluded = group === 'controls' ? combinedControls : group === 'options' ? combinedOptions : new Set<string>();
    const changed = { ...original };
    if (applyChangedKeys(changed, before, after, excluded)) result[group] = changed;
  }
  return result;
}

/**
 * Apply keys for which the ordered last supplier differs from the ordinary one.
 * @param target - Owned metadata to update.
 * @param before - Records in ordinary order.
 * @param after - Records in single-value order.
 * @param excluded - Keys reduced by independent rules.
 * @param groups - Nested hint records handled separately.
 * @returns Whether any key changed its supplier.
 */
function applyChangedKeys(
  target: Record<string, unknown>, before: readonly Schema[], after: readonly Schema[],
  excluded: ReadonlySet<string>, groups?: ReadonlySet<string>,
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
      if (schema !== previous) {
        target[key] = schema[key];
        changed = true;
      }
    }
  }
  return changed;
}
