import { trimmedArrays } from '../cache/valueMemos';

/**
 * Read the prefix an array showed without its empty end, whatever setting its field has now.
 * @param value - An array that may have been shown.
 * @returns The prefix `omitTrailingEmptyArray` gave for it, or undefined when it never left anything out.
 */
export const readTrimmedArray = (
  value: readonly unknown[],
): readonly unknown[] | undefined => trimmedArrays.get(value)?.result;
