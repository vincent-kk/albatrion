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
  /** Members of components that did not stabilize. */
  readonly exhausted: readonly Equation[];
}
