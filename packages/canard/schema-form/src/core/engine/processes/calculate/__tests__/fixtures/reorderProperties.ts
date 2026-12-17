import { isArray } from '@winglet/common-utils/filter';

import type { BlueprintSchema } from '../../../../structures/blueprint';

/** Keywords whose schema lists are followed into. */
const LIST_KEYWORDS = ['allOf', 'oneOf', 'anyOf'] as const;

/**
 * Copy a schema with every `properties` object declared in another order; nothing else changes.
 * @param schema - Authored schema; `allOf`, `oneOf`, `anyOf`, `items` and nested `properties` are followed
 * @param order - Receives the names of one `properties` object and its pointer, returns them in the new order
 * @param pointer - Pointer of `schema` inside the root schema; the root is the empty pointer
 * @returns A deep copy whose property declarations follow `order`
 */
export const reorderProperties = (
  schema: BlueprintSchema,
  order: (names: string[], pointer: string) => string[],
  pointer = '',
): BlueprintSchema => {
  if (schema === null || typeof schema !== 'object') return schema;
  const copy: BlueprintSchema = { ...schema };
  const properties = Reflect.get(schema, 'properties');
  if (properties !== undefined && properties !== null)
    Reflect.set(
      copy,
      'properties',
      Object.fromEntries(
        order(Object.keys(properties), pointer).map((name) => [
          name,
          reorderProperties(
            Reflect.get(properties, name),
            order,
            pointer + '/' + name,
          ),
        ]),
      ),
    );
  for (const keyword of LIST_KEYWORDS) {
    const list = Reflect.get(schema, keyword);
    if (isArray(list))
      Reflect.set(
        copy,
        keyword,
        list.map((entry: BlueprintSchema, index: number) =>
          reorderProperties(entry, order, `${pointer}/${keyword}/${index}`),
        ),
      );
  }
  const items = Reflect.get(Object(schema), 'items');
  if (items !== undefined)
    Reflect.set(
      copy,
      'items',
      reorderProperties(items, order, pointer + '/items'),
    );
  return copy;
};
