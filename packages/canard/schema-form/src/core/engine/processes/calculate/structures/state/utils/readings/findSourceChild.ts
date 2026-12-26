import { hasOwnProperty } from '@winglet/common-utils/lib';

import { VIRTUAL } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';

/**
 * Find the child that gives a declared name its part of an object's source: the live occurrence among the name's
 * alternatives, else the first. A virtual group has no source of its own.
 * @param state - The state; reads liveness and changes nothing.
 * @param id - An object occurrence.
 * @param name - The declared name.
 * @param alternatives - The local indices the object's template declares for the name.
 * @param own - The keys the object itself holds. One it holds for a hidden field is what the form shows there.
 * @returns The child's occurrence, or -1 when no child gives the name a source.
 */
export function findSourceChild(
  state: FormReading,
  id: number,
  name: string,
  alternatives: readonly number[],
  own: object,
): number {
  const map = state.instanceMap[id];
  let child = map[alternatives[0]];
  if (state.kind[child] === VIRTUAL) return -1;
  for (const local of alternatives)
    if (state.live[map[local]]) child = map[local];
  return !state.live[child] && hasOwnProperty(own, name) ? -1 : child;
}
