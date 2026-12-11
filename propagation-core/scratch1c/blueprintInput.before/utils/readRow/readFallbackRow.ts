import type { BlueprintNode, SchemaTypeName } from '../../../../blueprint';

/** Bit per kind; `integer` folds into `number`. */
const KIND_BITS: Readonly<Record<SchemaTypeName, number>> = { string: 1, number: 2, integer: 2, boolean: 4, object: 8, array: 16, null: 32 };

/**
 * Retype the anchor's row to the solved kinds when they differ from the row's: the row kind is the single
 * non-null kind (`integer` reads as `number`), `union` for several, `null` for none; a union with no container
 * routes of its own is a terminal that needs the sole layout.
 * @param anchor - The anchor edge's template
 * @param kinds - The solved kinds
 * @returns The anchor when its kinds fold to the same set, else a frozen row inheriting the anchor
 */
export function readFallbackRow(anchor: BlueprintNode, kinds: readonly SchemaTypeName[]): BlueprintNode {
  if (anchor.kind === 'virtual') return anchor;
  const nonNull = kinds.filter((kind) => kind !== 'null');
  const scalar = nonNull[0] ?? 'null';
  const kind = nonNull.length > 1 ? 'union' : scalar === 'integer' ? 'number' : scalar;
  const schemaType = nonNull.length > 1 ? Object.freeze(nonNull) : scalar;
  const isNullable = kinds.includes('null');
  if (foldKinds(schemaType) === foldKinds(anchor.schemaType) && isNullable === anchor.isNullable) return anchor;
  return Object.freeze(Object.create(anchor, {
    kind: { value: kind },
    schemaType: { value: schemaType },
    strategyCapability: { value: kind !== 'union' || anchor.hasUnionLayoutChildren ? anchor.strategyCapability : { kind: 'terminal', requiresSoleLayout: true } },
    isNullable: { value: isNullable },
  }));
}

/**
 * Fold a row's kinds to a bit set, ignoring `null` unless it is the only kind.
 * @param kinds - A row kind, a list of kinds, or none
 * @returns The bit set
 */
function foldKinds(kinds: SchemaTypeName | readonly SchemaTypeName[] | undefined): number {
  if (kinds === undefined) return KIND_BITS.null;
  if (typeof kinds === 'string') return KIND_BITS[kinds];
  const mask = kinds.reduce((bits, kind) => (kind === 'null' ? bits : bits | KIND_BITS[kind]), 0);
  return mask || KIND_BITS.null;
}
