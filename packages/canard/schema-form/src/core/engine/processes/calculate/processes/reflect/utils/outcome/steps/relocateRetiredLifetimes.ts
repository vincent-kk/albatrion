import type { FieldNodeRecord } from '../../../../../../../structures/record';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { relocateRetiredRecords } from '../../record/relocateRetiredRecords';

/**
 * Step P3 of the table for `departures` after `relocations` (`SettledOutcome.departures`): a departed lifetime has no relocation entry, so when its parent continues at another address its record takes
 * the parent's current address, and inside a departed parent it keeps its own (`relocateRetiredRecords.ts:4-9`). Only
 * a relocation can move a continuing parent, so without one nothing moves.
 * @param scope - The outcome's publication scope, after the departures and relocations steps.
 */
export function relocateRetiredLifetimes<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>): void {
  if (scope.retired.length && scope.outcome.relocations.length) relocateRetiredRecords(scope.retired);
}
