import type { ValidationIssue } from '../../types/issue';

/**
 * Narrow an entry of a shared issue store to an issue with an address.
 * @param value - An entry that a node holds.
 */
export const isValidationIssue = (value: unknown): value is ValidationIssue =>
  value !== null &&
  typeof value === 'object' &&
  'dataPath' in value &&
  typeof value.dataPath === 'string';
