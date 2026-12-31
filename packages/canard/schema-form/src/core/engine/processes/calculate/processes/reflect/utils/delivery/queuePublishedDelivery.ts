import type { FieldNodeRecord, Publication } from '../../../../../../structures/record';
import { placeKeptIssues } from '../../../../../validate';
import { queueValidationIssueMoves } from '../validation/queueValidationIssueMoves';
import { compareEngineEmissions } from './compareEngineEmissions';
import { queuePublishedChanges } from './queuePublishedChanges';

/**
 * Close the input ledger and queue events against the delivery endpoints.
 * @param context - Final records and the exact public changes to deliver
 */
export const queuePublishedDelivery = <Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
): void => {
  const { root, previousStrategies, reassignedNodes } = context;
  if (
    root.runtime.effectiveValidationErrors?.length &&
    (previousStrategies?.size || reassignedNodes?.size)
  )
    queueValidationIssueMoves(
      root,
      placeKeptIssues(root, [
        ...(previousStrategies?.keys() ?? []),
        ...(reassignedNodes ?? []),
      ]),
    );
  for (const [node, before] of previousStrategies ?? [])
    if (node.isDetached || before === node.behavior.strategy)
      previousStrategies!.delete(node);
  queuePublishedChanges(context, compareEngineEmissions(context));
};
