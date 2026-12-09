import { lcm } from '@winglet/common-utils/math';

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
