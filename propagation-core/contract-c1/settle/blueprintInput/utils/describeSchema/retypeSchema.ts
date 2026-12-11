import type { EffectiveSchema, SchemaTypeName } from '../../../../blueprint';

/** Retyped envelopes by merged envelope and solved kinds, so equal sites share one object. */
const retyped = new WeakMap<EffectiveSchema, Map<string, EffectiveSchema>>();

/**
 * State the solved kinds in a merged schema's `type` and `nullable`. When a selected facet lists `null` inside an
 * array `type` and there is no conflict, the kinds stay inline in `type`; otherwise `type` holds the non-null kinds
 * (one kind as a name, none as `null`) and `nullable: true` marks a nullable field. A merge whose keywords already
 * say this is kept; one built from the static kinds also needs no stray `nullable`.
 * @param merged - The merged envelope of the field's schema facets
 * @param kinds - The solved kinds
 * @param hasInlineNull - Whether a selected facet authors `null` inside an array `type`
 * @param usesStaticKinds - Whether no selected facet states kinds
 * @returns The merged envelope or a retyped copy
 */
export function retypeSchema(
  merged: EffectiveSchema,
  kinds: readonly SchemaTypeName[],
  hasInlineNull: boolean,
  usesStaticKinds: boolean,
): EffectiveSchema {
  const { schema } = merged;
  if (typeof schema === 'boolean' || schema.type === 'virtual') return merged;
  const nonNull = kinds.filter((kind) => kind !== 'null');
  const nullable = kinds.includes('null');
  const inline = nullable && !merged.hasTypeConflict && hasInlineNull;
  const sameType = Array.isArray(schema.type) ? sameList(schema.type, nonNull)
    : nonNull.length === 0 ? schema.type === 'null' : nonNull.length === 1 && schema.type === nonNull[0];
  const sameNullable = nullable === (schema.nullable === true || schema.type === 'null');
  if (inline ? schema.nullable === undefined && Array.isArray(schema.type) && sameList(schema.type, kinds)
    : sameType && sameNullable && (!usesStaticKinds || nullable || schema.nullable === undefined)) return merged;
  const key = (inline ? 'inline:' : 'split:') + kinds.join(',');
  let variants = retyped.get(merged);
  if (!variants) retyped.set(merged, (variants = new Map()));
  const held = variants.get(key);
  if (held) return held;
  const { nullable: _nullable, ...facets } = schema;
  const type = inline ? Object.freeze([...kinds]) : sameType ? schema.type
    : nonNull.length === 0 ? 'null' : nonNull.length === 1 ? nonNull[0] : Object.freeze(nonNull);
  const envelope: EffectiveSchema = Object.freeze({
    ...merged,
    schema: Object.freeze({ ...facets, type, ...(!inline && nullable && type !== 'null' && { nullable: true }) }),
  });
  variants.set(key, envelope);
  return envelope;
}

/**
 * Compare two lists entry by entry.
 * @param left - A list
 * @param right - A list
 * @returns Whether both hold the same entries in the same order
 */
function sameList(left: readonly unknown[], right: readonly unknown[]): boolean {
  return left.length === right.length && left.every((entry, index) => entry === right[index]);
}
