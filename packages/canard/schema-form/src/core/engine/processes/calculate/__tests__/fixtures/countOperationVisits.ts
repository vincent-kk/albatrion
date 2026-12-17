/**
 * Exercise the public entry before reporting the unavailable v1 slot lookup observation.
 * @param execute - A public entry with its own assertions and errors.
 */
export function countOperationVisits(execute: () => void): {
  sourceReads: number;
  recordVisits: number;
} {
  execute();
  throw new Error('Settlement observation unavailable: v1 source lookups and record visits');
}
