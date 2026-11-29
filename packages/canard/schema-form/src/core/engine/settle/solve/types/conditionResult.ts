import type { SchemaFormError } from '@/schema-form/errors';

import type { BoundGate } from './boundGate';
import type { ProjectedField } from './projectedField';

/** Last complete condition sweep and the evaluations that reached it. */
export interface ConditionResult {
  /** Last complete projection. */
  readonly root: ProjectedField;
  /** Latest success or failure of each attempted occurrence. */
  readonly outcomes: readonly {
    readonly occurrence: BoundGate;
    readonly error?: SchemaFormError;
  }[];
  /** Members whose condition component did not stabilize. */
  readonly exhausted: readonly BoundGate[];
}
