import type { Expectation, FieldHandle } from '../types';

/**
 * Describe an edit whose emission equals its reading.
 * @param handle - The field that still owns focus after the edit.
 * @param text - The complete expected text, including the untouched tail.
 * @param offset - Collapsed caret offset after the key.
 * @param other - Additional expected state from the same settlement.
 * @returns The subset of the probe that this checkpoint compares.
 */
export function screen(
  handle: FieldHandle,
  text: string,
  offset: number,
  other: Expectation = {},
): Expectation {
  return {
    focused: handle,
    sameAsMarked: true,
    selectionStart: offset,
    selectionEnd: offset,
    ...other,
    texts: { [handle]: text, ...other.texts },
    readings: { [handle]: text, ...other.readings },
  };
}
