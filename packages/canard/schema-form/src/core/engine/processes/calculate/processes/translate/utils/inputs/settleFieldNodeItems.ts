import { rejectArrayOperation } from './rejectArrayOperation';
import { readArrayLength } from '@/schema-form/core/engine/processes/calculate/processes/reflect';
import type { ArrayOperation, FieldNodeRecord } from '../../../../../../structures/record';
import { FieldNodeWriteKind, WriteOption } from '../../../../../../foundations/types/value';
import type { Reading } from '../../../../structures/contract/types/formEngine';
import { CYCLIC_INPUT, copyCallerInput } from '@/schema-form/core/engine/processes/calculate/structures/contract/utils/writes/copyCallerInput';
import { SCHEMA_TYPE_ARRAY } from '@/schema-form/constants/jsonSchemaTypes';
import {
  ARRAY_METHOD_INSERT,
  ARRAY_METHOD_PUSH,
} from '@/schema-form/core/engine/foundations/constants/arrayMethod';
import {
  OPERATION_KIND_ARRAY,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';
import {
  OUTCOME_KIND_SETTLED,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';
import { readEngineBinding } from '../state/readEngineBinding';
import { runEngineOperation } from '../state/runEngineOperation';
import { canEditItems } from './canEditItems';
import { isAutomaticOff } from './isAutomaticOff';

/**
 * Apply one array verb to a record's lifetime (definition table E12; `OperationInput` kind `array`): a live field that
 * cannot hold items refuses the verb with ARRAY_METHOD_ON_NON_ARRAY before any operation and the form stays unchanged
 * (`canEditItems`; product `processes/calculate/processes/translate/utils/inputs/settleFieldNodeItems.ts:25-30`); the root before the first
 * operation has no reading, so the record's own kind decides, as the product does for a record with no published field
 * (`node.behavior.type !== 'array'`, product `:28`); otherwise the engine runs
 * the verb as the caller's own replace with the form's automatic-write default (product `:31-43`, option
 * `Overwrite`), its outcome is published, and the caller receives the outcome's `verbResult` value. The verb's value
 * is read once, on entry, by the product's caller-input copy (`copyCallerInput`, as product `planArrayWrites.ts:35-53`
 * copies it), so the engine reads plain data; a payload the copy finds cyclic reaches the engine as given, whose own
 * refusal decides (`insertItem.ts`). The entry reads the item count (and the address) of the target's reading, the
 * empty root's when the root has no reading yet (before the first operation: count 0, address `[]`); the verb's
 * bounds are the engine's, reported through `verbResult` (contract `OperationInput` kind `array`). A detached
 * record reports its last length for push and insert and otherwise returns undefined.
 * @param node - The record the verb addressed.
 * @param edit - The verb.
 * @returns The verb's result: the length after a push or an insert, the removed or updated value, or undefined.
 */
export function settleFieldNodeItems<Self extends FieldNodeRecord<Self>>(node: Self, edit: ArrayOperation): unknown {
  const root = node.rootNode;
  const state = readEngineBinding(root);
  const target = state.binding.refs.get(node);
  const reading = target === undefined ? undefined : state.engine.read(target);
  if (target === undefined || (!reading && target !== state.engine.rootRef))
    return edit.kind === ARRAY_METHOD_PUSH || edit.kind === ARRAY_METHOD_INSERT ? readArrayLength(node) : undefined;
  if (reading ? !canEditItems(reading) : node.behavior.type !== SCHEMA_TYPE_ARRAY) return rejectArrayOperation(node, edit);
  const verb = copyVerbPayload(edit, reading?.itemCount ?? 0, reading?.segments ?? [], root);
  const outcome = runEngineOperation(state, node, { kind: OPERATION_KIND_ARRAY, target, verb }, FieldNodeWriteKind.CallerReplace, isAutomaticOff(WriteOption.Overwrite, root));
  return outcome.kind === OUTCOME_KIND_SETTLED ? outcome.verbResult?.value : undefined;
}

/** Copy a verb's value once against the item template at its position (product `planArrayWrites.ts:35-53`). */
function copyVerbPayload<Self extends FieldNodeRecord<Self>>(edit: ArrayOperation, itemCount: number, segments: Reading['segments'], root: Self): ArrayOperation {
  if (!('value' in edit)) return edit;
  const index = edit.kind === ARRAY_METHOD_PUSH ? itemCount : edit.index;
  const isPosition = Number.isInteger(index) && index >= 0 && index <= itemCount;
  const value = isPosition ? copyCallerInput(edit.value, root.runtime.blueprint.root, [...segments, index]) : copyCallerInput(edit.value);
  return value === CYCLIC_INPUT ? edit : { ...edit, value };
}
