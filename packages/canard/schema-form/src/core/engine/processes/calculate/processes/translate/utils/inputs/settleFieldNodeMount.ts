import {
  LOAD_SCOPE_MOUNT,
  OPERATION_KIND_LOAD,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';

import type { FieldNodeRecord } from '../../../../../../structures/record';
import { FieldNodeWriteKind } from '../../../../../../foundations/types/value';
import { readEngineBinding } from '../state/readEngineBinding';
import { runEngineOperation } from '../state/runEngineOperation';
import { isAutomaticOff } from './isAutomaticOff';

/**
 * Load a prepared root with the mount's automatic-write option.
 * @param root - The root record.
 * @param value - The load data.
 * @param option - The call's write option bits.
 */
export function settleFieldNodeMount<Self extends FieldNodeRecord<Self>>(root: Self, value: unknown, option: unknown): void {
  const state = readEngineBinding(root);
  runEngineOperation(state, root, { kind: OPERATION_KIND_LOAD, scope: LOAD_SCOPE_MOUNT, value }, FieldNodeWriteKind.Load, isAutomaticOff(option, root));
}
