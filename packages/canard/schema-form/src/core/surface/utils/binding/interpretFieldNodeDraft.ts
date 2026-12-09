import { isArray } from '@winglet/common-utils/filter';

import { readAcceptedValue } from '../../../engine';
import type { FieldNode } from '../../type';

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
  const schema = node.jsonSchema;
  const type = typeof schema === 'object' ? schema.type : node.schemaType;
  if (type === 'virtual')
    return { value: undefined, isMember: draft === undefined };
  const kinds = isArray(type) ? type : type === undefined ? [] : [type];
  const types =
    typeof schema === 'object' && schema.nullable === true
      ? [...kinds, 'null' as const]
      : kinds;
  const value = readAcceptedValue(draft, types);
  return { value, isMember: draft === undefined || value !== undefined };
};
