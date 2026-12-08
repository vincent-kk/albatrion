import type { DerivedResult } from './derivedResult';
import type { Equation } from './equation';
import type { EquationFact, EquationOccurrence } from './equationFact';
import type { ProjectedField } from './projectedField';
import type {
  RecursiveAdmission,
  RefusedRecursiveDemand,
} from './recursiveDemand';

/** Last complete sweep and the registers and facts computed within the solve. */
export interface EquationResult {
  /** Next layer ordinal after admitted discovery in this Solve. */
  readonly budgetLayer?: number;
  /** Most recent complete projection. */
  readonly root: ProjectedField;
  /** Latest result of evaluated declaration occurrences. */
  readonly outcomes: readonly EquationFact[];
  /** Held formula registers keyed by the field's current source slot. */
  readonly computed: ReadonlyMap<string, DerivedResult>;
  /** Concrete graph used to complete this layout. */
  readonly equations: readonly Equation[];
  /** Direct read predecessors indexed by equation ordinal. */
  readonly edges: readonly (readonly number[])[];
  /** Array outputs that can mask positions, shared by Solve and default reads. */
  readonly trimmed: readonly string[];
  /** Array whose next expansion exceeded the budget. */
  readonly arrayFailure?: ProjectedField;
  /** Additional charges spent to admit deferred recursive positions. */
  readonly demands?: ReadonlyMap<string, RecursiveAdmission>;
  /** Recursive places participating in a refused discovery layer. */
  readonly lineageFailure?: readonly RefusedRecursiveDemand[];
  /** Members of components that did not stabilize. */
  readonly exhausted: readonly Equation[];
}

/** Production layout result that exposes a compact immutable graph to readiness. */
export interface LayoutEquationResult extends EquationResult {
  /** Occurrences this layout reached and found applying to nothing; an earlier outcome of theirs does not stand. */
  readonly withdrawn: readonly EquationOccurrence[];
  /** Graph data used independently of working registers and the projection. */
  readonly defaultGraph: Pick<EquationResult, 'equations' | 'edges' | 'trimmed'>;
}
