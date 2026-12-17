import { FieldNodeEventType, queueNonSettleEvent } from '../../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../../structures/record';
import {
  readFieldNodeUnboundErrors,
  routeValidationIssues,
} from '../../../../../validation';

/**
 * Reassign a retained validator verdict after a strategy changes the live owners.
 * @param root - Fully bound final tree; its global verdict and issue paths are retained.
 */
export function republishStrategyIssues<Self extends FieldNodeRecord<Self>>(
  root: Self,
): void {
  const runtime = root.runtime;
  const issues = runtime.routedValidationErrors;
  if (!issues?.length) return;
  routeValidationIssues([root], issues);
  for (const node of runtime.validationChangedNodes ?? [])
    if (!node.isDetached)
      queueNonSettleEvent(
        node,
        FieldNodeEventType.UpdateError,
        runtime.validationErrors?.get(node) ?? [],
      );
  runtime.validationChangedNodes = undefined;
  for (const node of runtime.unboundValidationChangedNodes ?? [])
    if (!node.isDetached)
      queueNonSettleEvent(
        node,
        FieldNodeEventType.UpdateUnboundError,
        readFieldNodeUnboundErrors(node),
      );
  runtime.unboundValidationChangedNodes = undefined;
}
