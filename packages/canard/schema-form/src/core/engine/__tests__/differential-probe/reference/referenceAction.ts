import type { Settlement } from '../../step-reference/types';
import type { Action } from '../types';

/**
 * Express binding and structural actions in the reference's input vocabulary.
 * @param action - Engine action being replayed.
 * @returns The equivalent reference operation.
 */
export function referenceAction(action: Action): Settlement {
  if ('kind' in action && action.kind === 'form-reset')
    return { kind: 'load', value: action.value };
  if ('kind' in action && action.kind === 'input')
    return { path: action.path, value: action.value };
  if ('kind' in action && action.kind === 'clear')
    return { path: action.path, value: [] };
  return action;
}
