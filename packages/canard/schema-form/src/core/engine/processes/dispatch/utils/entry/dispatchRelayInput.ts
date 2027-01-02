import type { Fn } from '@aileron/declare';

import { recordInputEmission } from '../../../../structures/record';
import type { FieldNodeInputLifetime, FieldNodeRecord } from '../../../../structures/record';
import { copyCallerInput } from '../../../calculate';
import { FieldNodeState } from '../../../../foundations/types/state';
import type { WriteOption } from '../../../../foundations/types/value';
import { refuseDetachedWrite } from '../report/refuseDetachedWrite';
import { dispatchBatch } from './dispatchBatch';
import { dispatchClearExternalErrors } from './dispatchClearExternalErrors';
import { dispatchSetState } from './dispatchSetState';

/** State patch shared by relayed input entries. */
const EDITED_STATE_PATCH = { [FieldNodeState.Edited]: true };

/**
 * Relay one evaluated input through an overridden callback and its synchronous batch.
 * Record the relay before the callback can mutate its payload.
 * Clear external errors and mark the surviving input edited in the same batch.
 * @param node - Input occurrence whose relay belongs to this delivery
 * @param input - Value or updater evaluated against the current settled value
 * @param option - Caller write flags passed to the callback
 * @param relay - Callback that receives the value through its owning parent
 * @param lifetime - Mounted input associated with an input-origin write
 * @returns Nothing; a disposed node or root returns silently, and the outer batch owns delivery
 */
export const dispatchRelayInput = <
  Self extends FieldNodeRecord<Self>,
  Option extends WriteOption,
>(
  node: Self,
  input: unknown,
  option: Option,
  relay: Fn<[value: unknown, option: Option]>,
  lifetime?: FieldNodeInputLifetime,
): void => {
  if (node.isDisposed || node.rootNode.isDisposed) return;
  if (refuseDetachedWrite(node)) return;
  dispatchBatch(node, () => {
    const value = typeof input === 'function' ? input(node.__value__) : input;
    const capturedValue = copyCallerInput(value, node.blueprintNode);
    if (!node.isDisposed && !node.rootNode.isDisposed)
      recordInputEmission(node, capturedValue, lifetime);
    relay(value, option);
    if (node.isDisposed || node.rootNode.isDisposed) return;
    dispatchClearExternalErrors(node);
    dispatchSetState(node, EDITED_STATE_PATCH);
  });
};
