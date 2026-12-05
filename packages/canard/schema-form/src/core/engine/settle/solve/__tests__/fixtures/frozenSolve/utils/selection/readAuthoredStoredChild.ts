import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { append } from '../../../../../../../__tests__/step-reference/append';
import type { AuthoredStoredDeclaration } from './authoredStoredDeclaration';

/**
 * Select one authored property or array item declaration from a parent.
 * @param declaration - Schema declaration that may introduce this child.
 * @param token - Literal property key or numeric array position.
 * @returns Authored child with its reference resolution location, if declared.
 */
export function readAuthoredStoredChild(
  { schema, path }: AuthoredStoredDeclaration,
  token: string | number,
): AuthoredStoredDeclaration | undefined {
  if (typeof token === 'string') {
    const properties = schema.properties;
    if (!isPlainObject(properties) || !hasOwnProperty(properties, token))
      return;
    const child = properties[token];
    if (isPlainObject(child))
      return {
        schema: child,
        path: append(append(path, 'properties'), token),
        isFragment: false,
      };
    return;
  }
  const legacy = schema.prefixItems === undefined && isArray(schema.items);
  const positions = legacy ? schema.items : schema.prefixItems;
  if (isArray(positions) && token < positions.length) {
    const child = positions[token];
    if (isPlainObject(child))
      return {
        schema: child,
        path: append(
          append(path, legacy ? 'items' : 'prefixItems'),
          String(token),
        ),
        isFragment: false,
      };
    return;
  }
  const tail = legacy ? 'additionalItems' : 'items';
  const child = schema[tail];
  if (isPlainObject(child))
    return { schema: child, path: append(path, tail), isFragment: false };
  return undefined;
}
