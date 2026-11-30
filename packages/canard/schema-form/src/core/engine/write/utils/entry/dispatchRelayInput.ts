import type { Fn } from '@aileron/declare';

import type { FieldNodeRecord } from '../../../record';
import { copyCallerInput } from '../../../settle';
import { FieldNodeState } from '../../../types/state';
import type { WriteOption } from '../../../types/value';
import { dispatchBatch } from './dispatchBatch';
import { dispatchClearExternalErrors } from './dispatchClearExternalErrors';
import { dispatchSetState } from './dispatchSetState';

/** State patch shared by relayed input entries. */
const EDITED_STATE_PATCH = { [FieldNodeState.Edited]: true };

/**
 * Relay one evaluated input through an overridden callback and its synchronous batch.
 * Record a copy of the node's last relayed output value in runtime.inputRelays for the first settlement, taken
 * before the callback can change the emitted value; clear external errors and mark the surviving input edited in
 * the same batch.
 * @param node - Input occurrence whose unchanged committed value may omit Refresh
 * @param input - Value or updater evaluated against the current settled value
 * @param option - Caller write flags passed to the callback
 * @param relay - Callback that writes the value through its owning parent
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
): void => {
  if (node.isDisposed || node.rootNode.isDisposed) return;
  const runtime = node.rootNode.runtime;
  try {
    dispatchBatch(node, () => {
      const value =
        typeof input === 'function'
          ? input(node.__value__)
          : input;
      const relays = (runtime.inputRelays ??= []);
      const record = {
        node,
        path: node.path,
        value: copyCallerInput(value, node.blueprintNode),
      };
      const index = relays.findIndex((entry) => entry.node === node);
      if (index === -1) relays.push(record);
      else relays[index] = record;
      relay(value, option);
      if (node.isDisposed || node.rootNode.isDisposed) return;
      dispatchClearExternalErrors(node);
      dispatchSetState(node, EDITED_STATE_PATCH);
    });
  } finally {
    if (!runtime.batchDepth && runtime.inputRelays !== undefined)
      runtime.inputRelays = undefined;
  }
};
