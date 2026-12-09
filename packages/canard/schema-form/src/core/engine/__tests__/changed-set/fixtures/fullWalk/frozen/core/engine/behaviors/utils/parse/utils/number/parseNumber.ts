// Frozen for judge W from src/core/engine/behaviors/utils/parse/utils/number/parseNumber.ts at 544b08ba1.
import type { Optional } from '@aileron/declare';

/** Entire JSON number text, excluding legacy octal and non-finite spellings. */
const JSON_NUMBER = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/;

/** A decimal point or exponent mark that makes a number text non-integer. */
const DECIMAL_OR_EXPONENT_MARK = /[.eE]/;

/** Parse a whole numeric string while rejecting unsafe integer notation. */
export const parseNumber = (value: string): Optional<number> => {
  const text = value.trim();
  if (!JSON_NUMBER.test(text)) return undefined;
  const parsed = Number(text);
  if (!Number.isFinite(parsed)) return undefined;
  if (!DECIMAL_OR_EXPONENT_MARK.test(text) && !Number.isSafeInteger(parsed))
    return undefined;
  return parsed;
};
