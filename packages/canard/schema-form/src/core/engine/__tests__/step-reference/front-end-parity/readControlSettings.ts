import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { Schema } from '../types';

/** Model-facing controls whose presence is compared independently of their gates. */
const keys = [
  'derived',
  'injectTo',
  'default',
  'inactiveValue',
  'unsetOnInactive',
];

/**
 * Read observable control kinds and formula reads at their declared destination.
 * @param controls - One compiled or authored control group.
 * @param target - Occurrence receiving the controls.
 * @param derivedReads - Dependencies of the formula in the owner's scope.
 * @returns Settings identified by kind, destination and reads.
 */
export function readControlSettings(
  controls: Schema,
  target: string,
  derivedReads: () => readonly string[],
): string[] {
  return keys.flatMap((key) =>
    hasOwnProperty(controls, key)
      ? [JSON.stringify([key, target, key === 'derived' ? derivedReads() : []])]
      : [],
  );
}
