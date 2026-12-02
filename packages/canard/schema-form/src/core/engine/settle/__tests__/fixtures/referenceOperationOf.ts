import { isPlainObject } from '@winglet/common-utils/filter';

import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { Settlement } from '../../../__tests__/step-reference/types';
import { WriteOption } from '../../../types/value';
import type { FormContext } from '../../types/modelData';
import type { SettlementInput } from '../../types/operation';
import type { SettlementState } from '../../types/settlementState';
import type { WriteTarget } from '../../types/write';
import {
  CYCLIC_INPUT,
  copyCallerInput,
} from '../../utils/writes/copyCallerInput';
import { copyPlainData } from './copyPlainData';

/**
 * Translate one engine entry back into the reference's operation syntax, the inverse of `operationInput`.
 * @param input - Normalized entry the engine received from a public dispatch
 * @param state - Engine state before the entry applies; it resolves a held lifetime to its live address
 * @returns The same operation for the reference, or undefined when its target is no live field (a refused detached write)
 */
export function referenceOperationOf(
  input: SettlementInput,
  state: SettlementState,
): Settlement | undefined {
  const option =
    input.kind === 'write' ? input.write.origin.option : input.option;
  const flags =
    option & WriteOption.DisableAutomaticWrites
      ? { automatic: 'off' as const }
      : option & WriteOption.EnableAutomaticWrites
        ? { automatic: 'on' as const }
        : {};
  if (input.kind === 'load')
    return {
      kind: 'load',
      value: copyPlainData(input.value),
      context: input.context && copyContext(input.context),
      ...(state.disableAutomaticWrites ? { disableAutomaticWrites: true } : {}),
      ...flags,
    };
  if (input.kind === 'context')
    return { kind: 'context', value: copyContext(input.context), ...flags };
  const target = input.kind === 'write' ? input.write.target : input.target;
  const path = addressOf(target, state);
  if (path === undefined) return undefined;
  if (input.kind === 'write')
    return input.write.mode === 'merge'
      ? { path, value: copyPlainData(input.write.value), merge: true, ...flags }
      : { path, value: copyPlainData(input.write.value), ...flags };
  if (input.kind === 'reset') return { kind: 'reset', path, ...flags };
  if (input.kind === 'update') {
    const { update } = input;
    return {
      kind: 'update',
      path,
      update: (value) => {
        const copied = copyCallerInput(value);
        if (copied === CYCLIC_INPUT)
          throw Error('The reference supplied a value outside the model');
        return update(copied);
      },
      ...flags,
    };
  }
  const edit = input.operation;
  if (edit.kind === 'update')
    return {
      kind: 'updateItem',
      path,
      index: edit.index,
      value: copyPlainData(edit.value),
      ...flags,
    };
  if (edit.kind === 'push')
    return { kind: 'push', path, value: copyPlainData(edit.value), ...flags };
  if (edit.kind === 'insert')
    return {
      kind: 'insert',
      path,
      index: edit.index,
      value: copyPlainData(edit.value),
      ...flags,
    };
  if (edit.kind === 'remove')
    return { kind: 'remove', path, index: edit.index, ...flags };
  return { kind: edit.kind, path, ...flags };
}

/**
 * Resolve an engine write target to the data address the reference addresses.
 * @param target - Address, token path or held lifetime
 * @param state - Engine state whose last commit holds the live lifetimes
 * @returns The JSON pointer, or undefined for a lifetime that is no longer live
 */
function addressOf(
  target: WriteTarget,
  state: SettlementState,
): string | undefined {
  if ('segments' in target) return joinPointer([...target.segments]);
  if ('path' in target) return joinPointer(target.path.map(String));
  return state.baseline.fields.get(target.instance)?.context.dataPath;
}

/**
 * Copy a context record for the reference.
 * @param context - Context supplied with a load or a context operation
 * @returns An independent copy with the same function leaves
 */
function copyContext(context: FormContext): FormContext {
  const copied = copyPlainData(context);
  if (!isPlainObject<FormContext>(copied))
    throw Error('Expected a context record');
  return copied;
}
