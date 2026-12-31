import {
  FieldNodeEventType,
  queueNonSettleEvent,
} from '../../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../../structures/record';
import {
  placeValidationIssues,
  readFieldNodeUnboundErrors,
} from '../../../../../validate';

/**
 * Give the validator issues in effect at some records, and below them, to whoever edits their values now. No other record is touched,
 * and the validator is not asked.
 * @param root - Fully bound final tree.
 * @param nodes - Records whose value is held in another way than before; one that has left counts no more.
 */
export function reassignKeptIssues<Self extends FieldNodeRecord<Self>>(
  root: Self,
  nodes: Iterable<Self>,
): void {
  const { runtime } = root;
  const issues = runtime.effectiveValidationErrors;
  if (!issues?.length) return;
  placeValidationIssues(
    [...nodes].filter(({ isDetached }) => !isDetached),
    issues,
  );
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
