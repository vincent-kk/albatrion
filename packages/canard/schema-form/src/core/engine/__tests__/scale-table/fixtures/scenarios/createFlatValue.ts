/**
 * Build consistent source values for numbered fields in a flat branch.
 * @param fieldCount - Number of numbered fields to supply
 * @param value - Input for each field
 * @returns Complete input for the numbered portion of the branch
 */
export function createFlatValue(
  fieldCount: number,
  value: number,
): Record<string, number> {
  return Object.fromEntries(
    Array.from({ length: fieldCount }, (_, index) => [`v${index}`, value]),
  );
}
