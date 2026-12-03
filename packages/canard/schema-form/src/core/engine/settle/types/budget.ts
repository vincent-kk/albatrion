import type { DeclarationKey, FieldPath, InstanceId } from './address';

/** A lifetime already installed or identified by its provisional Solve slot. */
export type ChargeIdentity = InstanceId | string;

/** Counts and causal origins of one lifetime, by authored declaration. */
export interface LineageCounts<Identity extends ChargeIdentity = InstanceId>
  extends ReadonlyMap<DeclarationKey, number> {
  /** First charged lifetime inherited from the creation of this lifetime. */
  readonly origins?: ReadonlyMap<DeclarationKey, Identity>;
}

/** Operation-owned or Solve-local map that receives inherited causes and charges. */
export interface MutableLineage<Identity extends ChargeIdentity>
  extends Map<DeclarationKey, number> {
  /** Sparse origins, present only for declarations with an observed charge. */
  origins?: Map<DeclarationKey, Identity>;
}

/** The two coordinates admitted together for one layer. */
export interface ChargeLedger<Identity extends ChargeIdentity> {
  /** Inherited and spent counts, including detached lifetimes. */
  readonly lineage: Map<Identity, LineageCounts<Identity>>;
  /** Cross-branch charges by origin and declaration of each first firing. */
  readonly volumes: Map<Identity, ReadonlyMap<DeclarationKey, number>>;
  /** Spend available before this Solve for origins whose totals it has not advanced. */
  readonly readVolume?: (
    origin: Identity,
  ) => ReadonlyMap<DeclarationKey, number> | undefined;
}

/** A reaction or a recursive demand that proposes one authored charge. */
export interface ChargeRequest<Identity extends ChargeIdentity> {
  /** Lifetime whose path count is charged. */
  readonly instance: Identity;
  /** Stable identity of the authored declaration. */
  readonly declaration: DeclarationKey;
  /** Authored pointer used in failures. */
  readonly schemaPath: string;
  /** Address of the requested recursive place. */
  readonly materializedPath?: FieldPath;
  /** Causative lineages entering this demand during discovery. */
  readonly inherited?: LineageCounts<Identity>;
}

/** Coordinates installed after an entire layer has passed budget admission. */
export interface AdmittedCharge<Identity extends ChargeIdentity> {
  /** Repetitions along this charged path. */
  readonly count: number;
  /** First lifetime charging this declaration on the causal lineage. */
  readonly origin: Identity;
  /** Charges spent by this origin and declaration, including this action. */
  readonly volume: number;
}
