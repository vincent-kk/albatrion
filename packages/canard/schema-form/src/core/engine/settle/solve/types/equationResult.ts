import type { DerivedResult } from './derivedResult';
import type { Equation } from './equation';
import type { EquationFact } from './equationFact';
import type { ProjectedField } from './projectedField';

/** Last complete sweep and the registers and facts computed within the solve. */
export interface EquationResult {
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
  /** Array whose next expansion exceeded the budget. */
  readonly arrayFailure?: ProjectedField;
  /** Members of components that did not stabilize. */
  readonly exhausted: readonly Equation[];
}
