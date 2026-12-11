import type { FieldNodeRecord } from '../../../../record';
import { FieldNodeWriteKind } from '../../../../types/value';
import { readEngineBinding } from '../state/readEngineBinding';
import { runEngineOperation } from '../state/runEngineOperation';

/**
 * Change the form context (MODEL 98, 335), automatic writes following the form default.
 * @param root - The root record.
 * @param context - The new context.
 */
export function settleFieldNodeContext<Self extends FieldNodeRecord<Self>>(root: Self, context: Readonly<Record<string, unknown>>): void {
  runEngineOperation(readEngineBinding(root), root, { kind: 'context', value: context }, FieldNodeWriteKind.Automatic, root.runtime.disableAutomaticWrites === true);
}
