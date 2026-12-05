import type { PageVersion } from '../../checkpoint/PageVersion';

/** Content witnesses for one immutable observation, separate from its runtime reference. */
export interface CompoundValuePages {
  /** Array indexes differ from an object's own named properties. */
  readonly isArray: boolean;
  /** Array length including holes, or count of own object keys. */
  readonly width: number;
  /** Enumeration order of this version's named properties. */
  readonly order: readonly PropertyKey[] | undefined;
  /** Own addresses, in stable content coordinates independent of named enumeration order. */
  readonly presence: PageVersion<PropertyKey>;
  /** Child contents at the same coordinates, with opaque leaves kept by reference. */
  readonly values: PageVersion<unknown>;
}
