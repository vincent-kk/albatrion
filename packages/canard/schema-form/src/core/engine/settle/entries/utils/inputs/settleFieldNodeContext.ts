import {
  OPERATION_KIND_CONTEXT,
} from '@/schema-form/core/engine/settle/constants/operation';

import type { FieldNodeRecord } from '../../../../record';
import { FieldNodeWriteKind, WriteOption } from '../../../../types/value';
import { readEngineBinding } from '../state/readEngineBinding';
import { runEngineOperation } from '../state/runEngineOperation';
import { isAutomaticOff } from './isAutomaticOff';

/**
 * Change the form context (MODEL 98, 337), automatic writes following the form default.
 * @param root - The root record.
 * @param context - The new context.
 */
export function settleFieldNodeContext<Self extends FieldNodeRecord<Self>>(root: Self, context: Readonly<Record<string, unknown>>): void {
  runEngineOperation(readEngineBinding(root), root, { kind: OPERATION_KIND_CONTEXT, value: context }, FieldNodeWriteKind.Automatic, isAutomaticOff(WriteOption.Overwrite, root));
}
