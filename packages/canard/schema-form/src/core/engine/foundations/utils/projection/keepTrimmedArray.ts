import { trimmedArrays } from '../cache/valueMemos';

/**
 * Let a new array show the trimmed prefix of an earlier one, so every later `omitTrailingEmptyArray` of it gives that object.
 * @param value - The new array, longer than the prefix.
 * @param result - The prefix, whose entries are the first ones of the array by identity.
 */
export const keepTrimmedArray = (
  value: readonly unknown[],
  result: readonly unknown[],
): void => {
  trimmedArrays.set(value, { end: result.length, result });
};
