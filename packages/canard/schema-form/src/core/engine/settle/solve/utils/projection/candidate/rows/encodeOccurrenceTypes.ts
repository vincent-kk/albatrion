import type { SchemaTypeName } from '../../../../../../blueprint';

/** Each kind occupies three bits, with zero reserved for the end of the sequence. */
const typeCodes: Record<SchemaTypeName, number> = {
  null: 1, boolean: 2, integer: 3, number: 4, string: 5, object: 6, array: 7,
};

/**
 * Preserve type order in the numeric part of a row.
 * @param types - Distinct JSON kinds in candidate selection order
 * @returns Packed kind sequence, including the empty sequence
 */
export function encodeOccurrenceTypes(types: readonly SchemaTypeName[]): number {
  let sequence = 0;
  for (const type of types) sequence = (sequence << 3) | typeCodes[type];
  return sequence;
}
