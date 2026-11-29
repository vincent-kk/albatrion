import type { BlueprintExpression } from '../../../blueprint';
import type { SolveInput } from '../../types/solve';

/** Registers and compiled expression index local to one solution. */
export interface ProjectionState {
  /** Immutable input shared by every projection within this calculation. */
  readonly input: SolveInput;
  /** Active expressions indexed by their authored locations. */
  readonly expressions: ReadonlyMap<string, BlueprintExpression>;
  /** Decided conditions, with missing or undefined decisions suppressing both branches. */
  readonly decisions: ReadonlyMap<string, boolean | undefined>;
}
