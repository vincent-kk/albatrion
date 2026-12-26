import {
  OPERATION_KIND_CONTEXT,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';

import type { FieldNodeRecord } from '../../../../../../structures/record';
import { FieldNodeWriteKind } from '../../../../../../foundations/types/value';
import { readEngineBinding } from '../state/readEngineBinding';
import { runEngineOperation } from '../state/runEngineOperation';

/**
 * Change the form context.
 * @param root - The root record.
 * @param context - The new context.
 */
export function settleFieldNodeContext<Self extends FieldNodeRecord<Self>>(root: Self, context: Readonly<Record<string, unknown>>): void {
  runEngineOperation(readEngineBinding(root), root, { kind: OPERATION_KIND_CONTEXT, value: context }, FieldNodeWriteKind.Automatic);
}
