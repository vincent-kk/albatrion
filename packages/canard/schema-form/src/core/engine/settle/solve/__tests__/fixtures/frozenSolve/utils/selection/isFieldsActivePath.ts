// Frozen from 5d8267fd8 for the independent Solve oracle.
/**
 * Recognize the authored location of a fields group's active clause.
 * @param schemaPath - JSON Pointer to an authored gate.
 * @returns Whether the gate belongs to a fields entry.
 */
export function isFieldsActivePath(schemaPath: string): boolean {
  return /\/controls\/fields\/\d+\/controls\/active$/.test(schemaPath);
}
