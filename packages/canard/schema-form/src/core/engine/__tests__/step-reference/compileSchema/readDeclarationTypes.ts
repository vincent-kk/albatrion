import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { Kind, Schema } from '../types';
import { readExplicitKinds } from './readExplicitKinds';

/**
 * Extract a single declaration's types without following its branches.
 * @param schema - One authored field contribution.
 * @param inferStructure - Whether container keywords determine a kind at this address.
 * @returns Its ordered types, or undefined when it contributes no kind.
 */
export function readDeclarationTypes(
  schema: Schema,
  inferStructure = true,
): Kind[] | undefined {
  const explicit = readExplicitKinds(schema);
  if (explicit) return explicit;
  if (inferStructure) {
    if (schema.items !== undefined || schema.prefixItems !== undefined)
      return ['array'];
    if (schema.properties !== undefined) return ['object'];
  }
  if (hasOwnProperty(schema, 'enum') && !Array.isArray(schema.enum))
    return undefined;
  const values = Array.isArray(schema.enum) ? [...schema.enum] : [];
  if (hasOwnProperty(schema, 'const')) values.unshift(schema.const);
  const kinds: Kind[] = [];
  for (const value of values) {
    const type = value === null ? 'null' : typeof value;
    if (
      type !== 'null' &&
      type !== 'boolean' &&
      type !== 'string' &&
      type !== 'number'
    )
      return undefined;
    if (!kinds.includes(type)) kinds.push(type);
  }
  return kinds.length && kinds.filter((type) => type !== 'null').length <= 1
    ? kinds
    : undefined;
}
