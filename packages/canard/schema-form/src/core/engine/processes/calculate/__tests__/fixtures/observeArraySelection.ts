import type { PlainNode } from '../../../../__tests__/fixtures/createPlainNode';
import { observeArraySettlement } from './observeArraySettlement';

/**
 * Observe settlement for the array comparisons.
 * @param root - Committed tree whose public values and delivery ledgers are compared
 * @returns The settlement observation; throws when the observer returns no object
 */
export const observeArraySelection = (root: PlainNode): unknown => {
  const observation = observeArraySettlement(root);
  if (observation === null || typeof observation !== 'object')
    throw new Error('Expected settlement observation');
  return observation;
};
