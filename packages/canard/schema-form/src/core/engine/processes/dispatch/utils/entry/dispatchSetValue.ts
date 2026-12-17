import { FormErrorCode, SchemaFormError } from '../../../../../../errors';
import type { FieldNodeInputLifetime, FieldNodeRecord } from '../../../../structures/record';
import { isMergeWrite, settleFieldNodeValue } from '../../../calculate';
import { FieldNodeWriteKind, WriteOption } from '../../../../foundations/types/value';
import { captureChainError } from '../chain/captureChainError';
import { enterFieldNodeChain } from '../chain/enterFieldNodeChain';
import { exitFieldNodeChain } from '../chain/exitFieldNodeChain';
import { refuseDetachedWrite } from '../report/refuseDetachedWrite';

/**
 * Settle a public value write at the call site.
 * @param node - Live or retained target occurrence
 * @param input - Value or updater evaluated at its call site
 * @param option - Replacement, merge, and automatic-write flags
 * @param source - Binding-only origin carried independently of public flags
 * @param lifetime - Mounted input associated with an input-origin write
 * @returns Nothing; outer entry owns notification and failures
 */
export const dispatchSetValue = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  input: unknown,
  option: WriteOption = WriteOption.Overwrite,
  source?: FieldNodeWriteKind.Input,
  lifetime?: FieldNodeInputLifetime,
): void => {
  if (node.rootNode.runtime.refuseSettlementCallbackWrite?.(node.path)) return;
  if (refuseDetachedWrite(node)) return;
  if (
    source === FieldNodeWriteKind.Input &&
    (node.isDisposed || node.rootNode.isDisposed)
  )
    return;
  if (!enterFieldNodeChain(node)) return;
  try {
    if (option & WriteOption.Overwrite && option & WriteOption.Merge)
      throw new SchemaFormError(
        FormErrorCode.InvalidWriteOption,
        'Overwrite and Merge cannot be combined',
        { path: node.path, option },
      );
    settleFieldNodeValue(
      node,
      input,
      option,
      source ??
        (isMergeWrite(option)
          ? FieldNodeWriteKind.CallerPartial
          : FieldNodeWriteKind.CallerReplace),
      lifetime,
    );
  } catch (error) {
    if (node.rootNode.runtime.batchDepth) throw error;
    captureChainError(node.rootNode.runtime, error);
  } finally {
    exitFieldNodeChain(node);
  }
};
