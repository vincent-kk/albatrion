/** A schema or a part of one, read by key. */
type Written = Readonly<Record<string, unknown>>;

/**
 * Write a form without the literal `active: true` of its schemas. Controls that hold nothing else go with it. What `controls`
 * holds is no schema, so an entry of `controls.fields` keeps its own.
 * @param schema - The form, or any part of it.
 */
export function dropLiteralConditions(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(dropLiteralConditions);
  if (typeof schema !== 'object' || schema === null) return schema;
  const kept = Object.entries(schema as Written).flatMap(([key, value]) => {
    if (key !== 'controls') return [[key, dropLiteralConditions(value)]];
    const { active, ...others } = value as Written;
    if (active !== true) return [[key, value]];
    return Object.keys(others).length ? [[key, others]] : [];
  });
  return Object.fromEntries(kept);
}
