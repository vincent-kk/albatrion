import type { FieldNodeRecord } from '../../../../record';
import { FieldNodeWriteKind } from '../../../../types/value';
import { attachEngineBinding } from '../state/attachEngineBinding';
import { publishHeldMount } from '../state/publishHeldMount';
import { readEngineBinding } from '../state/readEngineBinding';
import { runEngineOperation } from '../state/runEngineOperation';
import { isAutomaticOff } from './isAutomaticOff';

/**
 * Mount a root (settleFieldNodeMount.ts:17-21): a root without a state attaches its engine with the data; a root that
 * holds one loads the data with scope `mount`.
 * @param root - The root record.
 * @param value - The load data.
 * @param option - The call's write option bits.
 */
export function settleFieldNodeMount<Self extends FieldNodeRecord<Self>>(root: Self, value: unknown, option: unknown): void {
  if (root.runtime.settlementState === undefined) {
    publishHeldMount(attachEngineBinding(root, value), root);
    return;
  }
  runEngineOperation(readEngineBinding(root), root, { kind: 'load', scope: 'mount', value }, FieldNodeWriteKind.Load, isAutomaticOff(option, root));
}
