import type { DeclarationKey, FieldPath, InstanceId } from './address';

/** A lifetime already installed or identified by its provisional Solve slot. */
export type ChargeIdentity = InstanceId | string;

/** Identity and frozen ordering key of a declaration's first charge. */
export interface CausalOrigin {
  /** The owner's typed path at its first charge. */
  readonly path: FieldPath;
  /** Settlement layer at which the declaration first fired or demanded a place. */
  readonly layer: number;
}

/** Counts and causal origins of one lifetime, by authored declaration. */
export interface LineageCounts extends ReadonlyMap<DeclarationKey, number> {
  /** First charges inherited from the lifetime's causes. */
  readonly origins?: ReadonlyMap<DeclarationKey, CausalOrigin>;
}

/** Construction-time representation of counts and their independent origin join. */
export interface MutableLineage extends Map<DeclarationKey, number> {
  /** Sparse origins, present for declarations with an observed charge. */
  origins?: Map<DeclarationKey, CausalOrigin>;
}

/** The two coordinates admitted together for one layer. */
export interface ChargeLedger<Identity extends ChargeIdentity> {
  /** Own spend of each lifetime, including detached lifetimes. */
  readonly lineage: Map<Identity, LineageCounts>;
  /** Cross-branch charges keyed by the identity of the first charge. */
  readonly volumes: Map<CausalOrigin, ReadonlyMap<DeclarationKey, number>>;
  /** Next layer ordinal, advanced only by nonempty admitted layers. */
  layer: number;
  /** Own spend available before this Solve. */
  readonly readLineage?: (instance: Identity) => LineageCounts | undefined;
  /** Origin volumes available before this Solve. */
  readonly readVolume?: (
    origin: CausalOrigin,
  ) => ReadonlyMap<DeclarationKey, number> | undefined;
}

/** A reaction or recursive demand proposing a charge against its owner. */
export interface ChargeRequest<Identity extends ChargeIdentity> {
  /** Lifetime whose path count is charged. */
  readonly instance: Identity;
  /** Stable identity of the authored declaration. */
  readonly declaration: DeclarationKey;
  /** Authored pointer used in failures. */
  readonly schemaPath: string;
  /** Declaration order, independent of the occurrence's allocation and visit order. */
  readonly order: readonly number[];
  /** Typed address of the lifetime supplying the charge. */
  readonly path: FieldPath;
  /** Requested address of a recursive place. */
  readonly materializedPath?: FieldPath;
  /** Causative ancestry entering this charge. */
  readonly inherited?: LineageCounts;
}

/** A line of ancestry originating in an admitted charge. */
export interface LineageCharge {
  /** Declaration of the charge. */
  readonly declaration: DeclarationKey;
  /** Repetitions along this charged path. */
  readonly count: number;
  /** First charge on the lineage. */
  readonly origin: CausalOrigin;
}

/** Coordinates installed after an entire layer has passed budget admission. */
export interface AdmittedCharge extends LineageCharge {
  /** Total after admitting the whole group of this origin and declaration. */
  readonly volume: number;
}
