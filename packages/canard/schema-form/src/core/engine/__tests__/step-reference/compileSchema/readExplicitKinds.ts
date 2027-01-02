import { hasOwnProperty } from '@winglet/common-utils/lib';

import { OutsideReferenceError } from '../OutsideReferenceError';
import type { Kind, Schema } from '../types';
import { unknownKind } from './unknownKind';

/**
 * Decode an explicit type without consulting structural or literal evidence.
 * @param schema - Declaration carrying the authoring type and optional nullability.
 * @param schemaPath - Authored pointer when validating construction admission.
 * @returns Ordered explicit types, or undefined when the keyword is absent.
 * @throws A construction diagnostic for invalid type evidence at a supplied pointer.
 */
export function readExplicitKinds(
  schema: Schema,
  schemaPath?: string,
): Kind[] | undefined {
  if (!hasOwnProperty(schema, 'type')) return undefined;
  const declared = Array.isArray(schema.type) ? schema.type : [schema.type];
  const kinds: Kind[] = [];
  for (const type of declared) {
    if (!isKind(type)) {
      if (schemaPath !== undefined) unknownKind(schemaPath);
      throw new OutsideReferenceError('type');
    }
    if (schemaPath !== undefined && kinds.includes(type))
      unknownKind(schemaPath);
    kinds.push(type);
  }
  if (schemaPath !== undefined && kinds.length === 0) unknownKind(schemaPath);
  if (kinds.includes('number') && kinds.includes('integer'))
    kinds.splice(kinds.indexOf('integer'), 1);
  if (schema.nullable === true && !kinds.includes('null')) kinds.push('null');
  return kinds;
}

/**
 * Check one authored member of the explicit type list.
 * @param type - Unchecked member of the type keyword.
 * @returns Whether the member names a modeled JSON Schema kind.
 */
function isKind(type: unknown): type is Kind {
  return (
    type === 'string' ||
    type === 'number' ||
    type === 'integer' ||
    type === 'boolean' ||
    type === 'object' ||
    type === 'array' ||
    type === 'null'
  );
}
