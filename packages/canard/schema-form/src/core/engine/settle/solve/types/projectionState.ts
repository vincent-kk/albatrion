import type { BlueprintExpression } from '../../../blueprint';
import type { SolveInput } from '../../types/solve';
import type { DerivedResult } from './derivedResult';
import type { RecursiveDemand } from './recursiveDemand';

/** Registers and compiled expression index local to one solution. */
export interface ProjectionState {
  /** Immutable input shared by every projection within this calculation. */
  readonly input: SolveInput;
  /** Active expressions indexed by their authored locations. */
  readonly expressions: ReadonlyMap<string, BlueprintExpression>;
  /** Decided conditions, with missing or undefined decisions suppressing both branches. */
  readonly decisions: Map<string, boolean | undefined>;
  /** Held-formula registers for the selected declarations of this invocation. */
  readonly computed: Map<string, DerivedResult>;
  /** Capacities discovered from previous complete layouts of this calculation. */
  readonly arrayPositions: ReadonlyMap<string, number>;
  /** Recursive positions approved by this calculation's lineage checks. */
  readonly recursivePositions: ReadonlyMap<string, RecursiveDemand>;
}
