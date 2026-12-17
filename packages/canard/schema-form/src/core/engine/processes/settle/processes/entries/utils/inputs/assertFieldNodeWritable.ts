import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';
import type { FieldNodeRecord } from '../../../../../../structures/record';

/**
 * Reject an unmarked write against a retired binding occurrence.
 * @param node - Target whose old committed reads remain available
 * @returns Nothing when the target belongs to a retained tree
 * @throws SchemaFormError with FormErrorCode.DisposedNodeWrite for a retired tree
 */
export const assertFieldNodeWritable = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): void => {
  if (node.isDisposed || node.rootNode.isDisposed)
    throw new SchemaFormError(
      FormErrorCode.DisposedNodeWrite,
      `Cannot write disposed node at ${node.path}`,
      { path: node.path },
    );
};
