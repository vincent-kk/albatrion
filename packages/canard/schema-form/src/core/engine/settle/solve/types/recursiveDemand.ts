import type { DeclarationKey, FieldPath } from '../../types/address';

/** A selected declaration requests a shape at a recursive back edge. */
export interface RecursiveDemand {
  /** Authored identity shared by repeated requests. */
  readonly declaration: DeclarationKey;
  /** Current address of the deferred shape. */
  readonly path: FieldPath;
  /** Slot of the preceding field on this lineage. */
  readonly ownerSlot: string;
}
