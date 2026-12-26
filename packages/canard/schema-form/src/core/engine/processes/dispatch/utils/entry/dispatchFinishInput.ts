import type { FieldNodeRecord } from '../../../../structures/record';
import { settleFieldNodeValue } from '../../../calculate';
import { FieldNodeWriteKind, WriteOption } from '../../../../foundations/types/value';
import { runFieldNodeWrite } from './utils/runFieldNodeWrite';

/**
 * Finish input through its behavior row and commit a changed automatic value.
 * @param node - Input occurrence whose current source may require trimming
 * @returns Nothing; unchanged finishes do not write
 */
export const dispatchFinishInput = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): void => {
  if (node.isDisposed || node.rootNode.isDisposed) return;
  runFieldNodeWrite(node, () => {
    const value = node.behavior.finishInput(node);
    if (value === undefined || value === node.source) return;
    settleFieldNodeValue(node, value, WriteOption.Overwrite, FieldNodeWriteKind.Automatic);
  });
};
