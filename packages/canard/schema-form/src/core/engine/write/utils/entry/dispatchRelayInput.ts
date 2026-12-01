import type { Fn } from '@aileron/declare';

import { isDescendantPath } from '@/schema-form/helpers/jsonPointer';

import { recordInputEmission } from '../../../record';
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
 * Capture the relay before the callback can mutate it and record it on an overlapping source write.
 * Clear external errors and mark the surviving input edited in the same batch.
 * @param node - Input occurrence whose written emission belongs to this delivery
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
      const value = typeof input === 'function' ? input(node.__value__) : input;
      const capturedValue = copyCallerInput(value, node.blueprintNode);
      const recordEnclosingRelay = runtime.recordRelayWrite;
      let hasRecorded = false;
      runtime.recordRelayWrite = (writtenPaths) => {
        recordEnclosingRelay?.(writtenPaths);
        if (hasRecorded || node.isDisposed || node.rootNode.isDisposed) return;
        const path = node.path;
        for (const written of writtenPaths)
          if (
            written === path ||
            isDescendantPath(path, written) ||
            isDescendantPath(written, path)
          ) {
            hasRecorded = true;
            recordInputEmission(node, capturedValue);
            break;
          }
      };
      try {
        relay(value, option);
      } finally {
        runtime.recordRelayWrite = recordEnclosingRelay;
      }
      if (node.isDisposed || node.rootNode.isDisposed) return;
      dispatchClearExternalErrors(node);
      dispatchSetState(node, EDITED_STATE_PATCH);
    });
  } finally {
    if (!runtime.batchDepth && runtime.inputEmissions !== undefined)
      runtime.inputEmissions = undefined;
  }
};
