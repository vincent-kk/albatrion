import { FormErrorCode, SchemaFormError } from '../../../../../../errors';
import { getFeatureNodeIndex } from '../../../../blueprint';
import { captureFieldNodeChange } from '../../../../record';
import type { FieldNodeRecord } from '../../../../record';
import type { Publication } from '../../../../record';
import { calculateStateKeys } from './calculateStateKeys';
import { appendPublicationFailure } from '../delivery/appendPublicationFailure';

/**
 * Write final local controls and defer all failed expressions until commit.
 * @param context - Calculated final shape and deferred failure list
 * @returns Nothing; record fields and changed nodes carry the result
 */
export const publishControlledProperties = <Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
): void => {
  const index = getFeatureNodeIndex(context.root.runtime.blueprint);
  if (!index.stateKeyNodes.size && !index.stateKeyChildren.size) return;
  const result = calculateStateKeys(
    context.root,
    context.stateDirtyNodes,
    context.selectedDeclarationIds,
    (source) =>
      !source.isDetached,
  );
  for (const { node, visible, readOnly, disabled } of result.entries) {
    if (
      node.isVisible !== visible ||
      node.isReadOnly !== readOnly ||
      node.isDisabled !== disabled
    )
      context.changedNodes.add(node);
    node.isVisible = captureFieldNodeChange(node, 'isVisible', visible);
    node.isReadOnly = captureFieldNodeChange(node, 'isReadOnly', readOnly);
    node.isDisabled = captureFieldNodeChange(node, 'isDisabled', disabled);
  }
  for (const failure of result.failures) {
    const { path, schemaPath, cause } = failure;
    appendPublicationFailure(
      context,
      new SchemaFormError(
        FormErrorCode.ExpressionThrew,
        `State key expression failed at ${schemaPath}`,
        { path, schemaPath, cause },
      ),
      'expression',
    );
  }
};
