import type { FieldNodeRecord, Publication } from '../../../../../../structures/record';
import { reassignKeptIssues } from '../validation/reassignKeptIssues';
import { compareEngineEmissions } from './compareEngineEmissions';
import { queuePublishedChanges } from './queuePublishedChanges';

/**
 * Close the input ledger and queue events against the delivery endpoints.
 * @param context - Final records and the exact public changes to deliver
 */
export const queuePublishedDelivery = <Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
): void => {
  const { previousStrategies, successorNodes } = context;
  if (previousStrategies?.size || successorNodes?.size)
    reassignKeptIssues(context.root, [
      ...(previousStrategies?.keys() ?? []),
      ...(successorNodes ?? []),
    ]);
  for (const [node, before] of previousStrategies ?? [])
    if (node.isDetached || before === node.behavior.strategy)
      previousStrategies!.delete(node);
  queuePublishedChanges(context, compareEngineEmissions(context));
};
