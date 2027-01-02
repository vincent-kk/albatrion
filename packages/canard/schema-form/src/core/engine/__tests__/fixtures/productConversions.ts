import type { Conversions } from '../wave-reference/interpretation';

const NUMBER_TEXT = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/;

/** The product's scalar conversion table, written from DECISIONS.md without engine code. */
export const PRODUCT_CONVERSIONS: Conversions = {
  asString: (value) =>
    typeof value === 'boolean' || Number.isFinite(value)
      ? String(value)
      : undefined,
  fallback: (value) => {
    if (typeof value === 'boolean') return Number(value);
    if (value === 0 || value === 1) return value === 1;
    if (typeof value !== 'string') return undefined;
    if (value === 'true' || value === 'false') return value === 'true';
    return NUMBER_TEXT.test(value.trim()) ? Number(value) : undefined;
  },
};
