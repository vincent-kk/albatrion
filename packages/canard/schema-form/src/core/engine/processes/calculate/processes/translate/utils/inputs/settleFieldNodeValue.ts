import {
  OPERATION_KIND_UPDATE,
  WRITE_MODE_MERGE,
  WRITE_ORIGIN_INPUT,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';

import type { FieldNodeInputLifetime, FieldNodeRecord } from '../../../../../../structures/record';
import { FieldNodeWriteKind } from '../../../../../../foundations/types/value';
import type { WriteOption } from '../../../../../../foundations/types/value';
import type { OperationInput } from '../../../../structures/contract/types/formEngine';
import { readEngineBinding } from '../state/readEngineBinding';
import { runEngineOperation } from '../state/runEngineOperation';
import { isAutomaticOff } from './isAutomaticOff';
import { isMergeWrite } from './isMergeWrite';

/** Unwinds an updater whose root was disposed while it ran, before the engine writes its result. */
const RETIRED_UPDATER = Symbol('retired updater');

/**
 * Write a record's value (MODEL 63, 65, 278, 337): a function input is an updater of the published value, any other
 * input a write; a merge option merges, any other replaces. A held record whose lifetime ended does nothing. An
 * updater whose root is disposed while it runs has no result: disposal is a fact of the records, which only the entry
 * sees, so the entry unwinds before the engine writes (the product's rule, processes/calculate/processes/translate/utils/inputs/
 * settleFieldNodeValue.ts:43-48 at the base commit).
 * @param node - The record written.
 * @param input - The value or updater.
 * @param option - The call's write option bits.
 * @param kind - The call's write kind; `Input` marks an input element's emission.
 * @param lifetime - The input lifetime of an input emission.
 */
export function settleFieldNodeValue<Self extends FieldNodeRecord<Self>>(node: Self, input: unknown, option: WriteOption, kind: FieldNodeWriteKind, lifetime?: FieldNodeInputLifetime): void {
  const state = readEngineBinding(node.rootNode);
  const target = state.binding.refs.get(node);
  if (target === undefined) return;
  const mode: 'merge' | 'replace' = isMergeWrite(option) ? WRITE_MODE_MERGE : 'replace';
  const root = node.rootNode;
  const origin: 'input' | 'call' =
    kind === FieldNodeWriteKind.Input ? WRITE_ORIGIN_INPUT : 'call';
  const operation: OperationInput = typeof input === 'function'
    ? { kind: OPERATION_KIND_UPDATE, target, update: (value: unknown): unknown => {
      const wasDisposed = root.isDisposed;
      const result: unknown = input(value);
      if (!wasDisposed && root.isDisposed) throw RETIRED_UPDATER;
      return result;
    }, mode, origin }
    : { kind: 'write', target, value: input, mode, origin };
  try {
    runEngineOperation(state, node, operation, kind, isAutomaticOff(option, root), lifetime);
  } catch (error) {
    if (error !== RETIRED_UPDATER) throw error;
  }
}
