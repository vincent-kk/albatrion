import type { FieldNodeRecord } from '../../../../../../../structures/record';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { publishInactiveRoot } from '../utils/publishInactiveRoot';
import { retireLifetimeRecord } from '../utils/retireLifetimeRecord';

/**
 * Unbind departed lifetimes in preceding layout order (phase P2). Descendant records detach at their
 * previous addresses and move after their parents. The form handle publishes an inactive root.
 * @param scope - The outcome's publication scope; `retired` gains the records.
 */
export function retireDepartures<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>): void {
  const { binding, delivery } = scope;
  for (const { ref, original } of scope.outcome.departures) {
    const node = binding.records.get(ref);
    if (!node) continue;
    if (node === delivery.root) publishInactiveRoot(node, delivery);
    else {
      retireLifetimeRecord(node, original, delivery);
      delivery.exitedNodes.add(node);
      scope.retired.push(node);
    }
    binding.records.delete(ref);
    binding.refs.delete(node);
    binding.readings.delete(ref);
  }
}
