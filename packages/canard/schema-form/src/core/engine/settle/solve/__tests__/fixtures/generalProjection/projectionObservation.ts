import type { EquationResult } from '../../../types/equationResult';
import type { ProjectedField } from '../../../types/projectedField';

/** One isolated arm of the projection comparison. */
interface ProjectionObservation {
  /** Whether the frozen implementation supplies the solver's projection. */
  frozen: boolean;
  /** Observe every canonical equation cursor when comparing early projected reads. */
  observesEveryCursor: boolean;
  /** Reverse only the independent authored traversal. */
  reverse: boolean;
  /** Number of Solve invocations in this form. */
  solves: number;
  /** All equation and completion observations for this form. */
  readings: unknown[];
  /** Reference ordinals local to one form arm. */
  identities: Map<object, number>;
  /** Test-only capture hook. */
  read?: (label: string, root: ProjectedField) => void;
  /** Optional observer of a completed layout's live repair entries. */
  inspectLayout?: (solution: EquationResult) => void;
}

/** Shared by the Vitest interposition modules and their one test file. */
export const projectionObservation: ProjectionObservation = {
  frozen: false,
  observesEveryCursor: false,
  reverse: false,
  solves: 0,
  readings: [],
  identities: new Map(),
};
