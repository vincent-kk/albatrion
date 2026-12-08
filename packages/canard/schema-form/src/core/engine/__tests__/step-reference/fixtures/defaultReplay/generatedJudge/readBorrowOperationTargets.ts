import type { ReplayScene } from '../types';

type Schema = ReplayScene['schema'];

/** @param schema - Authored declaration. @returns The declaration and each overlapping fragment. */
function fragments(schema: Schema): Schema[] {
  return [schema, ...[schema.allOf, schema.oneOf, schema.anyOf].flatMap((entries) =>
    entries?.flatMap((entry) => fragments(entry as Schema)) ?? []),
    ...[schema.then, schema.else].flatMap(entry => entry ? fragments(entry as Schema) : [])];
}

/** @param schema - One declaration. @param key - Next live segment. @returns Matching direct templates. */
function templates(schema: Schema, key: string): Schema[] {
  if ('properties' in schema && schema.properties?.[key]) return [schema.properties[key] as Schema];
  if (!/^\d+$/.test(key)) return [];
  const prefix = 'prefixItems' in schema ? schema.prefixItems?.[Number(key)] : undefined;
  const items = 'items' in schema ? schema.items : undefined;
  const item = prefix ?? (Array.isArray(items) ? items[Number(key)] : items);
  return item && typeof item === 'object' ? [item as Schema] : [];
}

/**
 * Find the authored templates that can receive an operation at this pointer.
 * @param schema - Root authored schema
 * @param path - Root-relative replay pointer, empty for the form
 * @returns Matching declarations, including overlapping alternatives
 */
export function readBorrowOperationTargets(schema: Schema, path: string): readonly Schema[] {
  let declarations = [schema];
  for (const key of path ? path.slice(1).split('/') : [])
    declarations = declarations.flatMap((part) => fragments(part).flatMap((entry) => templates(entry, key)));
  return declarations.flatMap(fragments);
}
