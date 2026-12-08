/**
 * Produce a structural schema key retaining container shapes, schema keywords and type names.
 * @param value - An authored schema or nested keyword value
 * @param keyword - Its enclosing keyword, where type values retain their meaning
 * @returns A canonical serializable shape independent of data property names and literal values
 */
export function readBorrowSchemaStructure(value: unknown, keyword?: string): unknown {
  if (typeof value === 'string' && keyword !== 'type') return ['literal', 'string'];
  if (['number', 'function', 'boolean'].includes(typeof value)) return ['literal', typeof value];
  if (Array.isArray(value)) return value.map((item) => readBorrowSchemaStructure(item, keyword));
  if (!value || typeof value !== 'object') return value;
  if (keyword === 'properties' || keyword === 'patternProperties' || keyword === 'virtual')
    return Object.values(value).map((entry) => readBorrowSchemaStructure(entry));
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
    .map(([key, item]) => [key, readBorrowSchemaStructure(item, key)]));
}
