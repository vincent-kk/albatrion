import { FormErrorCode, SchemaFormError } from '../../../../../errors';
import type { FieldNodeInputLifetime, FieldNodeRecord } from '../../../record';
import { isMergeWrite, settleFieldNodeValue } from '../../../settle';
import { FieldNodeWriteKind, WriteOption } from '../../../types/value';
import { captureChainError } from '../chain/captureChainError';
import { enterFieldNodeChain } from '../chain/enterFieldNodeChain';
import { exitFieldNodeChain } from '../chain/exitFieldNodeChain';
import { resolveHeldWriteNode } from '../report/resolveHeldWriteNode';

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
  const current = resolveHeldWriteNode(node);
  if (!current) return;
  if (
    source === FieldNodeWriteKind.Input &&
    (current.isDisposed || current.rootNode.isDisposed)
  )
    return;
  if (!enterFieldNodeChain(current)) return;
  try {
    if (option & WriteOption.Overwrite && option & WriteOption.Merge)
      throw new SchemaFormError(
        FormErrorCode.InvalidWriteOption,
        'Overwrite and Merge cannot be combined',
        { path: current.path, option },
      );
    settleFieldNodeValue(
      current,
      input,
      option,
      source ??
        (isMergeWrite(option)
          ? FieldNodeWriteKind.CallerPartial
          : FieldNodeWriteKind.CallerReplace),
      lifetime,
    );
  } catch (error) {
    if (current.rootNode.runtime.batchDepth) throw error;
    captureChainError(current.rootNode.runtime, error);
  } finally {
    exitFieldNodeChain(current);
  }
};
