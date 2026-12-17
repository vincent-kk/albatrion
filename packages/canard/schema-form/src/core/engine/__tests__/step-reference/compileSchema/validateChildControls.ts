import { OutsideReferenceError } from '../OutsideReferenceError';
import type { Schema } from '../types';

/**
 * Reject controls outside the directly addressed child vocabulary.
 * @param controls - Values written in a fragment or fields clause.
 */
export function validateChildControls(controls: Schema): void {
  for (const name of Object.keys(controls))
    if (
      ![
        'active',
        'default',
        'derived',
        'inactiveValue',
        'unsetOnInactive',
        'resetInteraction',
      ].includes(name)
    )
      throw new OutsideReferenceError(name);
}
