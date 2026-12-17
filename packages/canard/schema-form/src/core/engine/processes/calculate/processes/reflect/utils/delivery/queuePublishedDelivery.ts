import type { FieldNodeRecord, Publication } from '../../../../../../structures/record';
import { republishStrategyIssues } from '../validation/republishStrategyIssues';
import { compareEngineEmissions } from './compareEngineEmissions';
import { queuePublishedChanges } from './queuePublishedChanges';

/**
 * Close the input ledger and queue events against the delivery endpoints.
 * @param context - Final records and the exact public changes to deliver
 */
export const queuePublishedDelivery = <Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
): void => {
  const { previousStrategies } = context;
  if (previousStrategies?.size) {
    republishStrategyIssues(context.root);
    for (const [node, before] of previousStrategies)
      if (node.isDetached || before === node.behavior.strategy)
        previousStrategies.delete(node);
  }
  queuePublishedChanges(context, compareEngineEmissions(context));
};
