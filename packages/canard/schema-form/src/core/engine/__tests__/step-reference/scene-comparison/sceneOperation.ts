import type { SceneStep } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/types';

import { OutsideReferenceError } from '../OutsideReferenceError';
import type { Settlement } from '../types';

/**
 * Translate an authored scene step into its reference operation.
 * @param step - Scene step other than a note or batch boundary.
 * @returns Operation with the same caller input.
 */
export function sceneOperation(step: SceneStep): Settlement {
  if ('set' in step) {
    if (step.hidden)
      throw new OutsideReferenceError('step: non-enumerable input');
    return { path: step.set, value: step.value, merge: step.merge };
  }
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
