import { isPlainObject } from '@winglet/common-utils/filter';

import type { Settlement } from '../../../../__tests__/step-reference/types';
import { copyPlainData } from './copyPlainData';
import { CYCLIC_INPUT, copyCallerInput } from '../../structures/contract/utils/writes/copyCallerInput';
import { joinPointer } from '../../../../../../helpers/jsonPointer';
import type { Calculator, OperationInput, Target } from '../../structures/contract/types/calculator';

/**
 * Translate one contract operation into the reference's operation syntax.
 * @param input - The operation the entries gave `operate`.
 * @param engine - The engine before the operation; it resolves a held lifetime to its address.
 * @returns The same operation for the reference, or undefined when its target is a lifetime that is not live
 */
export function referenceOperationOf(input: OperationInput, engine: Calculator): Settlement | undefined {
  if (input.kind === 'load') return { kind: 'load', value: copyPlainData(input.value), context: input.context === undefined ? undefined : copyContext(input.context) };
  if (input.kind === 'context') return { kind: 'context', value: copyContext(input.value) };
  const path = addressOf(input.target, engine);
  if (path === undefined) return undefined;
  if (input.kind === 'write')
    return input.mode === 'merge' ? { path, value: copyPlainData(input.value), merge: true } : { path, value: copyPlainData(input.value) };
  if (input.kind === 'reset') return { kind: 'reset', path };
  if (input.kind === 'update') {
    const { update } = input;
    return {
      kind: 'update',
      path,
      update: (value) => {
        const copied = copyCallerInput(value);
        if (copied === CYCLIC_INPUT) throw Error('The reference supplied a value outside the model');
        return update(copied);
      },
    };
  }
  const verb = input.verb;
  if (verb.kind === 'update') return { kind: 'updateItem', path, index: verb.index, value: copyPlainData(verb.value) };
  if (verb.kind === 'push') return { kind: 'push', path, value: copyPlainData(verb.value) };
  if (verb.kind === 'insert') return { kind: 'insert', path, index: verb.index, value: copyPlainData(verb.value) };
  if (verb.kind === 'remove') return { kind: 'remove', path, index: verb.index };
  return { kind: verb.kind, path };
}

/**
 * Resolve a contract target to the data address the reference addresses. The root lifetime is the root's address
 * also before the form's first operation, when it has no reading yet (`Calculator.rootRef`).
 * @param target - A held lifetime or segments from the root.
 * @param engine - The engine at the previous boundary.
 * @returns The JSON pointer, or undefined for another lifetime with no reading (not live)
 */
function addressOf(target: Target, engine: Calculator): string | undefined {
  const segments = typeof target !== 'number' ? target.segments : target === engine.rootRef ? [] : engine.read(target)?.segments;
  return segments && joinPointer(segments.map(String));
}

/**
 * Copy a context record for the reference.
 * @param context - The context of a load or a context operation.
 * @returns An independent copy with the same function leaves
 * @throws Error when the context is not a record
 */
function copyContext(context: unknown): Readonly<Record<string, unknown>> {
  const copied = copyPlainData(context);
  if (!isPlainObject<Record<string, unknown>>(copied)) throw Error('Expected a context record');
  return copied;
}
