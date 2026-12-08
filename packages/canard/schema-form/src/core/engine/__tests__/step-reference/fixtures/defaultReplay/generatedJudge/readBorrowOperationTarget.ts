import type { ReplayOperation, ReplayScene } from '../types';

type Schema = ReplayScene['schema'];

/** @param schema - Authored declaration. @returns The declaration and each overlapping fragment. */
function fragments(schema: Schema): Schema[] {
  return [schema, ...[schema.allOf, schema.oneOf, schema.anyOf].flatMap((entries) =>
    entries?.flatMap((entry) => fragments(entry as Schema)) ?? [])];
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
 * Resolve a generated operation's authored target, including item and alternative templates.
 * @param schema - Root authored schema
 * @param operation - Operation to classify
 * @returns A target category for the interaction census
 */
export function readBorrowOperationTarget(schema: Schema, operation: ReplayOperation): string {
  if (!('path' in operation) || !operation.path) return 'form';
  if (operation.kind === 'insert' || operation.kind === 'remove' || operation.kind === 'move' || operation.kind === 'update'
    || operation.kind === 'push' || operation.kind === 'pop' || operation.kind === 'clear')
    return /\/\d+\//.test(operation.path) ? 'array within item' : 'array';
  let declarations = [schema];
  for (const key of operation.path.slice(1).split('/'))
    declarations = declarations.flatMap((part) => fragments(part).flatMap((entry) => templates(entry, key)));
  const kinds = new Set(declarations.flatMap((part) => part.type ?? []));
  if (kinds.has('object') && kinds.has('array')) return 'split container';
  if (kinds.has('object')) return 'object';
  if (kinds.has('array')) return /\/\d+\//.test(operation.path) ? 'array within item' : 'array';
  return kinds.size === 0 ? 'untyped declaration' : 'field';
}
