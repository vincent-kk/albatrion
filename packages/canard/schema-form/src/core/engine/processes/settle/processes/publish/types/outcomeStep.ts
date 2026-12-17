import type { FieldNodeRecord } from '../../../../../structures/record';
import type { SettledOutcome } from '../../../structures/contract/types/operationOutcome';
import type { OutcomeScope } from './outcomeScope';

/**
 * One row of the publisher's step table: the outcome member the step publishes, its phase, and the step. A new outcome list adds one step file and one row; no other step changes.
 */
export interface OutcomeStep {
  /**
   * The outcome member the step reads; `readings` stands for `arrivals`, `reloads` and `readingChanges` together, and
   * `childRefs` for that member of the readings they installed.
   */
  readonly list: keyof SettledOutcome | 'readings' | 'childRefs';
  /**
   * The step's phase, a label of the table's order constraints (`OUTCOME_STEPS`): P1 resets and the refresh member, P2
   * retirements, P3 relocations and bindings, P4 readings, P5 child links, P6 sources, root facts, reports and misfits,
   * P7 staging. Opening the scope before the table runs is P0.
   */
  readonly position: 'P1' | 'P2' | 'P3' | 'P4' | 'P5' | 'P6' | 'P7';
  /**
   * Publish the step's list onto the records.
   * @param scope - The outcome's publication scope; a step may set the members later steps read.
   */
  readonly publish: <Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>) => void;
}
