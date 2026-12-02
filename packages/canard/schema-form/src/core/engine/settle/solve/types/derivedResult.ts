import type { SchemaFormError } from '@/schema-form/errors';

import type { NodeStrategy } from '../../../types/strategy';
import type { DerivedKey } from '../../types/fieldMemory';
import type { ModelValue } from '../../types/modelData';

/** Local evaluation register for a selected formula. */
export interface DerivedResult {
  /** Occurrence key and published dependency tuple for this value. */
  readonly key: DerivedKey;
  /** Working strategy for which this value and its protection were evaluated. */
  readonly strategy: NodeStrategy;
  /** Proposed value or retained raw source when no defined proposal applies. */
  readonly value: ModelValue;
  /** Whether the formula supplies a new base for its descendants. */
  readonly isFormula: boolean;
  /** A selected load default holds the initial source until its reaction can run. */
  readonly isInitialHold?: true;
  /** Present when the call attempted this declaration. */
  readonly evaluation?: {
    readonly error?: SchemaFormError;
    /** Data path whose formula result contained a recognized back edge. */
    readonly refusedValuePath?: string;
  };
}
