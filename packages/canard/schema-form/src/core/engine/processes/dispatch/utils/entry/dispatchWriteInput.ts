import type { FieldNodeInputLifetime, FieldNodeRecord } from '../../../../structures/record';
import { FieldNodeState } from '../../../../foundations/types/state';
import type { WriteOption } from '../../../../foundations/types/value';
import { FieldNodeWriteKind } from '../../../../foundations/types/value';
import { refuseDetachedWrite } from '../report/refuseDetachedWrite';
import { dispatchBatch } from './dispatchBatch';
import { dispatchClearExternalErrors } from './dispatchClearExternalErrors';
import { dispatchSetState } from './dispatchSetState';
import { dispatchSetValue } from './dispatchSetValue';

/** State patch that marks an input occurrence edited. */
const EDITED_STATE_PATCH = { [FieldNodeState.Edited]: true };

/**
 * Group input value, external-error clearing and edited under one marked entry.
 * @param node - Input occurrence, including a retired late callback target
 * @param input - Value or updater evaluated at the call site
 * @param option - Replacement, merge, and automatic-write flags
 * @param lifetime - Mounted input associated with an input-origin write
 * @returns Nothing; disposed input callbacks are silently discarded, while detached callbacks follow the development warning rule
 */
export const dispatchWriteInput = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  input: unknown,
  option?: WriteOption,
  lifetime?: FieldNodeInputLifetime,
): void => {
  if (node.isDisposed || node.rootNode.isDisposed) return;
  if (refuseDetachedWrite(node)) return;
  dispatchBatch(node, () => {
    dispatchSetValue(node, input, option, FieldNodeWriteKind.Input, lifetime);
    if (node.isDisposed || node.rootNode.isDisposed) return;
    dispatchClearExternalErrors(node);
    dispatchSetState(node, EDITED_STATE_PATCH);
  });
};
