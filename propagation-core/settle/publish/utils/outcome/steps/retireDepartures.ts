import type { FieldNodeRecord } from '../../../../../record';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { retireLifetimeRecord } from '../utils/retireLifetimeRecord';

/**
 * Step P2 of the table for `departures`: in list order (parent before child), each
 * departed lifetime's record is retired at its previous address, joins the publication's exited records and is unbound
 * from its lifetime; the records are kept in `scope.retired` for the step that moves them after their parents.
 * @param scope - The outcome's publication scope; `retired` gains the records.
 */
export function retireDepartures<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>): void {
  const { binding, delivery } = scope;
  for (const { ref, original } of scope.outcome.departures) {
    const node = binding.records.get(ref);
    if (!node) continue;
    retireLifetimeRecord(node, original, delivery);
    delivery.exitedNodes.add(node);
    binding.records.delete(ref);
    binding.readings.delete(ref);
    scope.retired.push(node);
  }
}
