import type { FieldNodeRecord } from '../../../../record';
import { isEngineBinding } from '../../../publish';
import type { EngineBinding } from '../../types/engineBinding';
import { attachEngineBinding } from './attachEngineBinding';

/**
 * Read the engine binding of a root, attaching it at the first entry call that is not a mount. Attaching operates
 * nothing: the call's own operation is the root's first, with the call's options, whatever its kind (the product's
 * attachRecordSettlement.ts:20-23 runs no operation).
 * @param root - The root record.
 * @returns The root's binding.
 * @throws Error when the root's settlement state belongs to another engine
 */
export function readEngineBinding<Self extends FieldNodeRecord<Self>>(root: Self): EngineBinding<Self> {
  const state = root.runtime.settlementState;
  if (state === undefined) return attachEngineBinding(root, root.runtime.loadSnapshot);
  if (!isEngineBinding<Self>(state)) throw new Error('unsupported: a settlement state of another engine');
  return state;
}
