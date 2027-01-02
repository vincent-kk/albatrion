import { isArray } from '@winglet/common-utils/filter';

import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';
import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import { readAcceptedValue } from '../../../engine';
import type { FieldNode } from '../../type';
import { readFieldNodeOwnSchema } from './readFieldNodeOwnSchema';

/**
 * Binding-only; not exported from src/index.ts.
 * Interpret a draft against the node's current effective types without writing.
 * @param node - Public node supplying current solved type restrictions
 * @param draft - Uncommitted input; undefined is the clearing value
 * @returns Interpreted value and whether it belongs to the effective restriction
 */
export const interpretFieldNodeDraft = (
  node: FieldNode,
  draft: unknown,
): { value: unknown; isMember: boolean } => {
  const schema = readFieldNodeOwnSchema(node);
  const type = typeof schema === 'object' ? schema.type : node.schemaType;
  if (type === NODE_TYPE_VIRTUAL)
    return { value: undefined, isMember: draft === undefined };
  const kinds = isArray(type) ? type : type === undefined ? [] : [type];
  const types =
    typeof schema === 'object' && schema.nullable === true
      ? [...kinds, SCHEMA_TYPE_NULL]
      : kinds;
  const value = readAcceptedValue(draft, types);
  return { value, isMember: draft === undefined || value !== undefined };
};
