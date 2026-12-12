import type { FieldNodeRecord } from '../../../../../record';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { publishRecordChildren } from '../../record/publishRecordChildren';

/**
 * Step P5 of the table for `childRefs`: the child links of every installed lifetime whose
 * `childRefs` differs by identity from the reading installed before, in installation order.
 * @param scope - The outcome's publication scope, after the readings step.
 */
export function linkOutcomeChildren<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>): void {
  const { published, binding, delivery } = scope;
  for (const index of published.relinked)
    publishRecordChildren(published.nodes[index], published.readings[index].childRefs!.map((child) => binding.records.get(child)!), delivery, true);
}
