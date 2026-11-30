import type {
  BlueprintExpression,
  BlueprintGate,
  mergeEffectiveSchema,
} from '../../../blueprint';
import type { SolveInput } from '../../types/solve';
import type { BoundGate } from './boundGate';
import type { DerivedResult } from './derivedResult';
import type { RecursiveDemand } from './recursiveDemand';
import type { TupleEvaluation } from './tupleEvaluation';

/** Registers and compiled expression index local to one solution. */
export interface ProjectionState {
  /** Immutable input shared by every projection within this calculation. */
  readonly input: SolveInput;
  /** Active expressions indexed by their authored locations. */
  readonly expressions: ReadonlyMap<string, BlueprintExpression>;
  /** Caller-owned hint memo, with no entries carried across Solve calls. */
  readonly schemaMemo: NonNullable<Parameters<typeof mergeEffectiveSchema>[3]>;
  /** Decided conditions, with missing or undefined decisions suppressing both branches. */
  readonly decisions: Map<string, boolean | undefined>;
  /** Pure bindings reused while decisions change within this layout. */
  boundGates?: WeakMap<
    readonly BlueprintGate[],
    Map<string, readonly BoundGate[]>
  >;
  /** Held-formula registers for the selected declarations of this invocation. */
  readonly computed: Map<string, DerivedResult>;
  /** The latest evaluation of each virtual group's `derived` in this Solve, keyed by declaration and bound reads. */
  readonly tupleEvaluations: Map<string, TupleEvaluation>;
  /** Capacities discovered from previous complete layouts of this calculation. */
  readonly arrayPositions: ReadonlyMap<string, number>;
  /** Selected store slot at each array position switched during this calculation. */
  readonly folds: ReadonlyMap<string, string>;
  /** Recursive positions approved by this calculation's lineage checks. */
  readonly recursivePositions: ReadonlyMap<string, RecursiveDemand>;
}
