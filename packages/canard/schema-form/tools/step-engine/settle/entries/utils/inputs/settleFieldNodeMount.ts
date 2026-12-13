import type { FieldNodeRecord } from '../../../../record';
import { FieldNodeWriteKind } from '../../../../types/value';
import { attachEngineBinding } from '../state/attachEngineBinding';
import { readEngineBinding } from '../state/readEngineBinding';
import { runEngineOperation } from '../state/runEngineOperation';
import { isAutomaticOff } from './isAutomaticOff';

/**
 * Mount a root (settleFieldNodeMount.ts:17-21): a root without a state attaches its engine, which operates nothing;
 * then the mount is the call's own load of scope `mount`, with the call's automatic-write option. A mount without a
 * value of its own loads the configured snapshot (dispatchMount.ts:31 defaults it to `runtime.loadSnapshot`).
 * @param root - The root record.
 * @param value - The load data.
 * @param option - The call's write option bits.
 */
export function settleFieldNodeMount<Self extends FieldNodeRecord<Self>>(root: Self, value: unknown, option: unknown): void {
  const state = root.runtime.settlementState === undefined ? attachEngineBinding(root, value) : readEngineBinding(root);
  runEngineOperation(state, root, { kind: 'load', scope: 'mount', value }, FieldNodeWriteKind.Load, isAutomaticOff(option, root));
}
