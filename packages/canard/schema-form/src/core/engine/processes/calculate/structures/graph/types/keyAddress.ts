/** An address whose last names no declaration offers. */
export interface KeyAddress {
  /** The deepest declared field on the way, by its first layout. */
  readonly holder: number;
  /** The names below it. */
  readonly steps: readonly (string | number)[];
}
