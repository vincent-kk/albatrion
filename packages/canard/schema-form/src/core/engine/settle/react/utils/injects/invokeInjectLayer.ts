import type { InstanceId } from '../../../types/address';
import type { InjectReturns } from '../../../types/reactions';
import type {
  FieldReading,
  InjectAttachment,
} from '../../../types/solvedState';
import { invokeInject } from './invokeInject';

/**
 * Evaluate the already charged handlers in their merge order.
 * @param firing - Ordered attached rules approved for this layer.
 * @param fields - Immutable field readings shared by the layer.
 * @returns Every normalized entry and one outcome per evaluation.
 */
export function invokeInjectLayer(
  firing: readonly InjectAttachment[],
  fields: ReadonlyMap<InstanceId, FieldReading>,
): InjectReturns {
  const writes: InjectReturns['writes'][number][] = [];
  const evaluations: InjectReturns['evaluations'][number][] = [];
  for (const attachment of firing) {
    const value = fields.get(attachment.rule.instance)?.output;
    const evaluated = invokeInject(attachment, value);
    for (const write of evaluated.writes) writes.push(write);
    evaluations.push(evaluated.evaluation);
  }
  return { writes, evaluations };
}
