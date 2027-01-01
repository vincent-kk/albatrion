import type { SchemaFragment } from '../../../../../../../structures/blueprint';

/**
 * Tell whether some way leads from a shape to a piece without anything in between, or the shape itself, that has kinds.
 * @param fragments - The fragments with their ways.
 * @param piece - The fragment of the piece.
 * @param shape - The fragment of the shape.
 * @param settled - The fragments that have kinds. What stands below one narrows it and gives the field none.
 */
export function leadsUnsettled(
  fragments: readonly Pick<SchemaFragment, 'ways'>[],
  piece: number,
  shape: number,
  settled: ReadonlySet<number>,
): boolean {
  const met = new Set([piece]);
  for (const id of met)
    for (const { holderId, place } of fragments[id].ways) {
      // A property begins a field, so what holds it lies outside.
      if (place?.[0] === 0 || settled.has(holderId)) continue;
      if (holderId === shape) return true;
      met.add(holderId);
    }
  return false;
}
