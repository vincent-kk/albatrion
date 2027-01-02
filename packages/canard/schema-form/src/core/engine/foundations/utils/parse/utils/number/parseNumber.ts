import type { Optional } from '@aileron/declare';

/**
 * Read a text as a number the way the `Number` cast does, for every reader of a source or a draft.
 * @param value - The text; spaces around the number do not count.
 * @returns The number, or undefined where the cast gives no finite one and for a text without anything but spaces, which
 *   the cast would read as 0.
 */
export const parseNumber = (value: string): Optional<number> => {
  const parsed = Number(value);
  // Only a text that reads as 0 can be empty.
  if (!Number.isFinite(parsed) || (parsed === 0 && value.trim() === ''))
    return undefined;
  return parsed;
};
