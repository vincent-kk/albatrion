import { isArray } from '@winglet/common-utils/filter';

import type { SceneStep } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/types';
import { createSceneInput } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/createSceneInput';

import { OutsideReferenceError } from '../OutsideReferenceError';
import type { Settlement } from '../types';

/**
 * Translate an authored scene step into its reference operation.
 * @param step - Scene step other than a note or batch boundary.
 * @param held - Instance identities captured before the first scene step.
 * @param updaterInputs - Received values recorded by fixture updaters.
 * @returns Operation with the same caller input.
 */
export function sceneOperation(
  step: SceneStep,
  held: ReadonlyMap<string, number | undefined>,
  updaterInputs: unknown[],
): Settlement {
  if ('set' in step) {
    return { path: step.set, value: createSceneInput(step), merge: step.merge };
  }
  if ('setHeld' in step) {
    const instance = held.get(step.setHeld);
    if (instance === undefined)
      throw new OutsideReferenceError('setHeld: missing initial reference');
    return { kind: 'setHeld', instance, value: step.value };
  }
  if ('append' in step)
    return {
      kind: 'update',
      path: step.append,
      update(value) {
        updaterInputs.push(value);
        return [...(isArray(value) ? value : []), step.value];
      },
    };
  if ('input' in step) return { path: step.input, value: step.value };
  if ('push' in step)
    return { kind: 'push', path: step.push, value: step.value };
  if ('remove' in step)
    return { kind: 'remove', path: step.remove, index: step.index };
  if ('reload' in step) return { kind: 'load', value: step.reload };
  if ('context' in step) return { kind: 'context', value: step.context };
  if ('reset' in step) return { kind: 'reset', path: step.reset };
  throw new OutsideReferenceError('step: ' + Object.keys(step)[0]);
}
