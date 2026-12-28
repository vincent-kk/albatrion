/** A value written to an address that no live field owns, waiting for the next layout. */
export interface ParkedValue {
  /** The written source; undefined for a clear or for a name a whole write leaves out. */
  readonly value: unknown;
  /** Whether the write names some keys of an object only, so its other fields keep what they have. */
  readonly isPartial: boolean;
  /** Whether a rule gave a list around the address as a whole, which ends what its waiting rows were to appear with. */
  readonly isReplacing?: boolean;
}
