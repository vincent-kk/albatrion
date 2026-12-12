import type { Kind } from '../../types/engineContract/formInput';

/** Bit of the kind `string` in a kind set; the `K_*` bits are disjoint and combine by bitwise or. */
export const K_STRING = 1;

/** Bit of the kinds `number` and `integer`. */
export const K_NUMBER = 2;

/** Bit of the kind `boolean`. */
export const K_BOOLEAN = 4;

/** Bit of the kind `null`. */
export const K_NULL = 8;

/** Bit of the kind `object`. */
export const K_OBJECT = 16;

/** Bit of the kind `array`. */
export const K_ARRAY = 32;

/**
 * The bit of each kind name (contract type `Kind`), for folding a kind list into a set: `integer` shares the bit of
 * `number`, so two lists that differ only by that spelling or by order fold to the same set.
 */
export const KIND_BITS: Readonly<Record<Kind, number>> = Object.freeze({
  string: K_STRING,
  number: K_NUMBER,
  integer: K_NUMBER,
  boolean: K_BOOLEAN,
  null: K_NULL,
  object: K_OBJECT,
  array: K_ARRAY,
});
