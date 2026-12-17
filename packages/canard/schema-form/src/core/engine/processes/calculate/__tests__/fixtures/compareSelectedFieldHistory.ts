import { mountFieldNode } from '@/schema-form/core/surface';
import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import { applyAction } from '../../../../__tests__/differential-probe/engine/applyAction';
import type { Schema, Settlement } from '../../../../__tests__/step-reference/types';
import { buildFieldNodeTree } from '../../../../../surface/utils/binding/buildFieldNodeTree';
import { runOnStepReference } from './runOnStepReference';

/** Compare each dispatched operation with the independent reference. */
export function compareSelectedFieldHistory(
  schema: Schema,
  operations: readonly Settlement[],
) {
  const [first, ...writes] = operations;
  if (!first || !('kind' in first) || first.kind !== 'load')
    throw new Error('Expected a load before the observed history');
  return runOnStepReference(schema, () => {
    const root = buildFieldNodeTree({
      jsonSchema: schema,
      defaultValue: first.value,
      context: first.context,
      disableAutomaticWrites: first.disableAutomaticWrites,
    });
    observeCommittedReading(() => mountFieldNode(root));
    for (const input of writes)
      observeCommittedReading(() => applyAction(root, input));
    return root;
  });
}

/**
 * Continue the history after the delivery of a type conflict already seen by the reference follower.
 * @param operate - Mount or write that publishes one settled reading.
 * @throws Any error other than the committed type-conflict report.
 */
function observeCommittedReading(operate: () => void): void {
  try {
    operate();
  } catch (error) {
    if (!(error instanceof SchemaFormError) || error.code !== FormErrorCode.SharedNodeConflict)
      throw error;
  }
}
