import {
  LOAD_SCOPE_FORM_RESET,
  OPERATION_KIND_LOAD,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';

import type { FieldNodeRecord } from '../../../../../../structures/record';
import { FieldNodeWriteKind } from '../../../../../../foundations/types/value';
import { readEngineBinding } from '../state/readEngineBinding';
import { runEngineOperation } from '../state/runEngineOperation';
import { isAutomaticOff } from './isAutomaticOff';

/**
 * Reset the form to the caller's data (MODEL 411): a load of scope `formReset`.
 * @param root - The root record.
 * @param value - The load data.
 * @param option - The call's write option bits.
 */
export function settleFieldNodeFormReset<Self extends FieldNodeRecord<Self>>(root: Self, value: unknown, option: unknown): void {
  runEngineOperation(readEngineBinding(root), root, { kind: OPERATION_KIND_LOAD, scope: LOAD_SCOPE_FORM_RESET, value }, FieldNodeWriteKind.Load, isAutomaticOff(option, root));
}
