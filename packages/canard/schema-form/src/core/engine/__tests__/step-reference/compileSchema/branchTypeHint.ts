import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { Schema } from '../types';

/**
 * Retain a branch's structural type information independently of its selected settings.
 * @param schema - Branch declaration at a target field.
 * @returns Scalar or union type hints from the type keyword or enumerated literals.
 */
export function branchTypeHint(schema: Schema): Schema {
  const { type, nullable } = schema;
  if (type !== undefined)
    return nullable === undefined ? { type } : { type, nullable };
  const literals: unknown[] = hasOwnProperty(schema, 'const')
    ? [schema.const]
    : Array.isArray(schema.enum)
      ? schema.enum
      : [];
  const types: string[] = [];
  for (const value of literals) {
    const kind =
      value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
    if (
      ['null', 'array', 'object', 'number', 'boolean', 'string'].includes(
        kind,
      ) &&
      !types.includes(kind)
    )
      types.push(kind);
  }
  return types.length ? { type: types } : {};
}
