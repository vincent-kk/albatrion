import type { FieldNodeRecord } from '../../../../../../../structures/record';
import type { OutcomeScope } from '../../../types/outcomeScope';

/**
 * Install the initial and changed inactive lists after the publisher binds the live lifetimes.
 * @param scope - The boundary's engine, outcome, and public record binding.
 */
export function publishOutcomeInactiveEntries<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>): void {
  const { arrivals, inactiveChanges } = scope.outcome;
  if (!arrivals.length && !inactiveChanges.length) return;
  for (const refs of [arrivals, inactiveChanges])
    for (const ref of refs) {
      const node = scope.binding.records.get(ref)!;
      const entries = scope.engine.readInactiveEntries(ref);
      if (entries.length || node.__inactiveValues__ !== undefined) node.__inactiveValues__ = entries;
    }
}
