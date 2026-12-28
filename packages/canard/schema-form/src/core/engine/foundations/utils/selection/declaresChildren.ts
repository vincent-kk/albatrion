import { isPlainObject } from '@winglet/common-utils/filter';

/**
 * Identify a fragment with positions or names that receive its controls.
 * @param schema - The fragment's own schema, without its host's declarations
 * @returns Whether the fragment declares at least one child
 */
export function declaresChildren(schema: Readonly<Record<string, unknown>>): boolean {
  const { properties, prefixItems, items, additionalItems } = schema;
  if (isPlainObject(properties) && Object.keys(properties).length > 0) return true;
  if (Array.isArray(prefixItems) && prefixItems.length > 0) return true;
  return Array.isArray(items)
    ? items.length > 0 || isPlainObject(additionalItems)
    : isPlainObject(items);
}
