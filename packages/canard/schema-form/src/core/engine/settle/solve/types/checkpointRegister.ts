import type { DerivedResult } from './derivedResult';
import type { DerivedKey } from '../../types/fieldMemory';
import type { HeldCompoundValueProof } from '../utils/projection/compoundValue/HeldCompoundValueProof';

/** Result held by the occurrence that supplied it. */
export interface RegisterCell<Value> {
  /** Last canonical result, including an explicitly undefined gate decision. */
  readonly value: Value;
  /** Installation position in the prefix that produced this result. */
  readonly order: number;
}

/** Formula result and proof that it can be compared at another layout boundary. */
export interface FormulaCell extends RegisterCell<DerivedResult> {
  /** Set once by the owning prefix. Zero is uncertified, and the sign controls edit-journal reuse. */
  proof: number;
  /** The comparison key under which the compound inputs were certified, or a fresh proposal. */
  compoundReadAuthority?: DerivedKey | true;
  /** Sealed content pages or exact opaque reference of a completed held value. */
  heldValueProof?: HeldCompoundValueProof;
}

/** Decision and argument evidence for a bound gate in an occurrence row. */
export interface GateCell extends RegisterCell<boolean | undefined> {
  /** Ordered consumed facts of a successful evaluation, absent on failure or suppression. */
  readonly proof?: GateProof;
  /** The canonical cursor allocates a fresh identity for a consumed reading. */
  readonly hasFreshInputs?: true;
}

/** Immutable binding header followed by the occurrence's ordered consumed facts. */
export type GateProof = readonly unknown[];

/** Holder coordinates shared with the source journal. */
export const enum GateProofField {
  HostSlot = 2,
  HostInstance = 3,
  HostTemplate = 4,
}

/** One decision can use its row directly without allocating a map. */
interface SingleDecision {
  /** Bound occurrence key. */
  readonly key: string;
  /** Decision for this concrete occurrence. */
  readonly cell: GateCell;
}

/** Lookup by bound key stays direct for both a singleton and a shared host. */
export type DecisionRange = SingleDecision | Map<string, GateCell>;

/** Extra decision cells when this occurrence hosts at least one gate. */
export interface RegisterRange {
  /** Formula that last supplied the typed slot. */
  readonly formula: FormulaCell | undefined;
  /** Decisions by bound key in this occurrence. */
  readonly decisions: DecisionRange;
  /** Row editor token that may still update the decision range. */
  readonly owner: object;
}
