import type { DeclarationKey, FieldPath } from '../../types/address';
import type { AdmittedCharge, ChargeIdentity } from '../../types/budget';

/** A selected declaration requests a shape at a recursive back edge. */
export interface RecursiveDemand {
  /** Authored identity shared by repeated requests. */
  readonly declaration: DeclarationKey;
  /** Current address of the deferred shape. */
  readonly path: FieldPath;
  /** Slot of the preceding field on this lineage. */
  readonly ownerSlot: string;
}

/** An admitted request and the exact charge after inheriting the causative writes. */
export interface RecursiveAdmission
  extends RecursiveDemand,
    AdmittedCharge<ChargeIdentity> {}

/** A recursive demand refused in its complete discovery layer. */
export interface RefusedRecursiveDemand extends RecursiveDemand {
  /** First charged lifetime when this declaration exhausts its origin's volume. */
  readonly origin?: ChargeIdentity;
}
