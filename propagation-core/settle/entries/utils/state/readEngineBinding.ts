import type { FieldNodeRecord } from '../../../../record';
import { isEngineBinding } from '../../../publish';
import type { EngineBinding } from '../../types/engineBinding';
import { attachEngineBinding } from './attachEngineBinding';

/**
 * Read the engine binding of a root, attaching it at the first entry call that is not a mount: the root is then mounted
 * with its runtime's load data, as the product attaches its store at any first entry (attachRecordSettlement.ts:13-32).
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
