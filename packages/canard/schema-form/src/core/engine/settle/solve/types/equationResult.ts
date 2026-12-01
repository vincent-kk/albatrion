import type { DerivedResult } from './derivedResult';
import type { Equation } from './equation';
import type { EquationFact } from './equationFact';
import type { ProjectedField } from './projectedField';
import type { RecursiveAdmission, RecursiveDemand } from './recursiveDemand';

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
  /** Array outputs that can mask positions, shared by Solve and default reads. */
  readonly trimmed: readonly string[];
  /** Array whose next expansion exceeded the budget. */
  readonly arrayFailure?: ProjectedField;
  /** Additional charges spent to admit deferred recursive positions. */
  readonly demands?: ReadonlyMap<string, RecursiveAdmission>;
  /** Attempted recursive shape expansion that exceeded its lineage cap. */
  readonly lineageFailure?: RecursiveDemand;
  /** Members of components that did not stabilize. */
  readonly exhausted: readonly Equation[];
}
