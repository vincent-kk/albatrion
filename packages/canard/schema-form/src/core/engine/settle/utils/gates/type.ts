import type { BlueprintGate } from '../../../blueprint';
import type {
  GatePredicate,
  GatePredicateMemo,
} from '../../types/gatePredicate';

/** One live occurrence's gate host and memoized evaluation location. */
export interface GateOccurrence {
  /** Reusable blueprint gate descriptor. */
  gate: BlueprintGate;
  /** Absolute declaring host for this live occurrence. */
  hostPath: string;
  /** Lowest common ancestor of this host and its expression reads. */
  evaluationHostPath: string;
}

/** A registered occurrence with the evaluator and the values its last pure evaluation read. */
export interface EvaluatedGateOccurrence extends GateOccurrence {
  /** Last successful pure evaluation; absent before one and after a throwing attempt. */
  memo?: GatePredicateMemo;
  /** Evaluator whose inputs say what the occurrence reads. */
  readonly predicate: GatePredicate;
}

/** One decision of a settlement, kept until a host round end judges whether it is still current. */
export interface GateDecision<Self> {
  /** Registered occurrence that was decided. */
  readonly occurrence: EvaluatedGateOccurrence;
  /** Live node that evaluated it; a detached owner decides nothing again. */
  readonly owner: Self;
  /** Direct child whose own active gate was decided, when the gate is bound to an edge. */
  readonly edgeName: string | undefined;
  /** Result the evaluation returned, compared with a reference evaluation when no memo proves it current. */
  readonly value: boolean;
}

/** A consumer a flipped decision reschedules. */
export interface DecisionConsumer {
  /** Live consumer path. */
  readonly path: string;
  /**
   * True when the consumer is an array item that composes its own schema from the decision;
   * false when the consumer is a branch that reselects its children.
   */
  readonly isOwnSchema: boolean;
}
