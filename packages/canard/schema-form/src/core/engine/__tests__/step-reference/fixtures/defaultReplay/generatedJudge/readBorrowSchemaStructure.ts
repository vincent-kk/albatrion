/**
 * Collapse a sequence of identical structural entries.
 * @param entries - Serialized structures in their census order
 * @returns One representative key per consecutive run
 */
function collapse(entries: readonly string[]): string[] {
  return entries.filter((entry, index) => index === 0 || entry !== entries[index - 1]);
}

/**
 * Produce a structural schema key retaining container shapes, schema keywords and type names.
 * @param value - An authored schema or nested keyword value
 * @param keyword - Its enclosing keyword, where type values retain their meaning
 * @returns A canonical serializable shape independent of data property names and literal values
 */
export function readBorrowSchemaStructure(value: unknown, keyword?: string): unknown {
  if (typeof value === 'string' && keyword !== 'type') return ['literal', 'string'];
  if (['number', 'function', 'boolean'].includes(typeof value)) return ['literal', typeof value];
  if (Array.isArray(value)) {
    const items = value.map((item) => readBorrowSchemaStructure(item, keyword));
    return keyword === 'oneOf' ? collapse(items.map(item => JSON.stringify(item)).sort()) : items;
  }
  if (!value || typeof value !== 'object') return value;
  if (keyword === 'properties' || keyword === 'patternProperties' || keyword === 'virtual')
    return collapse(Object.values(value).map(entry => JSON.stringify(readBorrowSchemaStructure(entry))));
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
    .map(([key, item]) => [key, readBorrowSchemaStructure(item, key)]));
}
