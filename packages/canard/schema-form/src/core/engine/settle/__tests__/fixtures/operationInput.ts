import { isPlainObject } from '@winglet/common-utils/filter';

import {
  parsePointerSegments,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

import type { Settlement } from '../../../__tests__/step-reference/types';
import { WriteOption } from '../../../types/value';
import type { ModelData } from '../../types/modelData';
import type { SettlementInput } from '../../types/operation';
import type { WriteTarget } from '../../types/write';
import { callerWrite } from '../../utils/writes/callerWrite';
import { copyCallerInput } from '../../utils/writes/copyCallerInput';

/**
 * Translate operation syntax and copy the writes and loads supplied at entry.
 * @param operation - The same non-batch operation the reference will apply
 * @param instance - Lifetime translation from the independently kept form
 * @returns Model operation on independent engine state
 */
export function operationInput(
  operation: Settlement,
  instance?: number,
): SettlementInput {
  const option =
    operation.automatic === 'off'
      ? WriteOption.DisableAutomaticWrites
      : operation.automatic === 'on'
        ? WriteOption.EnableAutomaticWrites
        : WriteOption.None;
  if (!('kind' in operation))
    return {
      kind: 'write',
      write: callerWrite(
        writeTarget(operation.path),
        copyCallerInput(operation.value),
        operation.merge ? option | WriteOption.Merge : option,
      ),
    };
  if (operation.kind === 'load')
    return {
      kind: 'load',
      scope: 'mount',
      value: copyCallerInput(operation.value),
      option,
      context: isPlainObject<Readonly<Record<string, ModelData>>>(
        operation.context,
      )
        ? operation.context
        : undefined,
    };
  if (operation.kind === 'context') {
    if (!isPlainObject<Readonly<Record<string, ModelData>>>(operation.value))
      throw Error('Expected modeled context');
    return { kind: 'context', context: operation.value, option };
  }
  if (operation.kind === 'setHeld' || operation.kind === 'resetHeld') {
    if (instance === undefined)
      throw Error('Missing mount-local identity translation');
    return operation.kind === 'resetHeld'
      ? { kind: 'reset', target: { instance }, option }
      : {
          kind: 'write',
          write: callerWrite(
            { instance },
            copyCallerInput(operation.value),
            option,
          ),
        };
  }
  const target = writeTarget(operation.path);
  if (operation.kind === 'reset') return { kind: 'reset', target, option };
  if (operation.kind === 'update')
    return { kind: 'update', target, update: operation.update, option };
  if (operation.kind === 'updateItem')
    return {
      kind: 'array',
      target,
      operation: {
        kind: 'update',
        index: operation.index,
        value: operation.value,
      },
      option,
    };
  return { kind: 'array', target, operation, option };
}

/**
 * Decode an addressed caller operation unchanged at the action boundary.
 * @param path - Authored data address in one operation
 * @returns Absolute decoded names, resolved against the engine's own layout
 */
function writeTarget(path: string): WriteTarget {
  const segments = parsePointerSegments(resolvePointer('', path));
  if (
    !segments.every((segment): segment is string => typeof segment === 'string')
  )
    throw Error('Operation uses a reserved address');
  return { segments };
}
