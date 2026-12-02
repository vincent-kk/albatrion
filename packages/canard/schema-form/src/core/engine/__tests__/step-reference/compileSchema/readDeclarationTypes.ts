import { hasOwnProperty } from '@winglet/common-utils/lib';

import { OutsideReferenceError } from '../OutsideReferenceError';
import type { Kind, Schema } from '../types';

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
  if (hasOwnProperty(schema, 'type')) {
    const declared = Array.isArray(schema.type) ? schema.type : [schema.type];
    const types = declared.map(toKind);
    if (types.includes('number') && types.includes('integer'))
      types.splice(types.indexOf('integer'), 1);
    if (schema.nullable === true && !types.includes('null')) types.push('null');
    return types;
  }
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

/**
 * Check one explicit authored type.
 * @param type - Raw type keyword member.
 * @returns A recognized JSON Schema type.
 */
function toKind(type: unknown): Kind {
  if (
    type === 'string' ||
    type === 'number' ||
    type === 'integer' ||
    type === 'boolean' ||
    type === 'object' ||
    type === 'array' ||
    type === 'null'
  )
    return type;
  throw new OutsideReferenceError('type');
}
