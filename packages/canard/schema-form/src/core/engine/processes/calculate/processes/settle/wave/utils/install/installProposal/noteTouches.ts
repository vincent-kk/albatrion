import { isArray } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { isCanonicalArrayIndex } from '@/schema-form/core/engine/foundations/utils/paths/isCanonicalArrayIndex';

import type { State } from '../../../../../../structures/state/types/state';
import { isContainer } from '../../../../../../structures/state/utils/values/isContainer';
import type { ProposedNode, Touches } from '../../../types/proposal';
import { countChangedNames } from './countChangedNames';

/**
 * Note which writes at a node change the value at the end of their address. One that a protected value keeps out, or that
 * gives what stands there, changes nothing. One that a later write replaced is not looked at.
 * @param state - The state before the value is stored; read only.
 * @param node - The node.
 * @param value - The value the node will have.
 * @param touched - Gains the writes, with the number of names that lead to what changed.
 * @param isInMade - Whether the wave made the container around the node, so that every write below it changes something.
 * @returns Whether any write changes something.
 */
export function noteTouches(
  state: State,
  { id, ownerKind, name, writes }: ProposedNode,
  value: unknown,
  touched: Touches,
  isInMade: boolean,
): boolean {
  let hasTouched = false;
  for (const { names, write } of writes) {
    if (!touched.has(write)) continue;
    let end = value;
    let reached = 0;
    while (reached < names.length && hasPlace(end, names[reached]))
      end = getOwnProperty(end, names[reached++]);
    // A protected value without the container or the row there keeps the write out.
    if (reached < names.length) continue;
    const from = ownerKind === 'field' ? names : [name, ...names];
    const count = isInMade
      ? from.length
      : countChangedNames(state, id, from, end);
    if (count < 0) continue;
    hasTouched = true;
    const length = write.path.length + write.below.length;
    touched.set(write, length - from.length + count);
  }
  return hasTouched;
}
/** Tell whether a name can lead on from a value: any name of an object, and a position a list has. */
function hasPlace(
  value: unknown,
  name: string,
): value is Readonly<Record<string, unknown>> {
  return isArray(value)
    ? isCanonicalArrayIndex(name) && Number(name) < value.length
    : isContainer(value);
}
