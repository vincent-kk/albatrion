import { isPlainObject } from '@winglet/common-utils/filter';

import { sameModelValue } from '../../../../../utils/readings/sameModelValue';
import type { BoundDeclaration, GateFrame } from '../../../../types/boundDeclaration';
import {
  expandDeclarationBinding,
  readDeclarationBinding,
} from '../../../selection/declarationBinding';
import type { DeclarationBinding } from '../../../selection/declarationBinding';

/**
 * Compare bound coordinates and immutable authored inputs without examining input values.
 * @param before - Declaration from the existing layout
 * @param current - Candidate declaration at the corresponding occurrence
 * @returns Whether collectors bind the same declaration and relative reads
 */
export function sameCandidateDeclaration(before: DeclarationBinding, current: BoundDeclaration) {
  const next = readDeclarationBinding(current);
  if ('authored' in before && 'authored' in next && before.authored === next.authored)
    return before.pointer === next.pointer &&
      sameGateFrames(before.gateParent, next.gateParent) &&
      (before.typeAnchor === next.typeAnchor || sameModelValue(before.typeAnchor, next.typeAnchor, true));
  const { schema: oldSchema, gates: oldGates, ...oldFrame } = expandDeclarationBinding(before);
  const { schema, gates, ...frame } = current;
  return sameModelValue(oldFrame, frame, true) &&
    sameModelValue(oldGates, gates, true) &&
    (oldSchema === schema ||
      (oldFrame.controlHost !== undefined &&
        isPlainObject(oldSchema) && isPlainObject(schema) &&
        sameModelValue(oldSchema.controls, schema.controls, true)));
}

/**
 * Compare the ordered occurrence frames consumed by an authored declaration.
 * @param left - Previously bound parent frame
 * @param right - Parent frame in the reached projection
 * @returns Whether both chains expose the same relative addresses
 */
function sameGateFrames(left: GateFrame | undefined, right: GateFrame | undefined): boolean {
  while (left !== right) {
    if (!left || !right || left.pointer !== right.pointer ||
      ('parent' in left) !== ('parent' in right)) return false;
    left = left.parent;
    right = right.parent;
  }
  return true;
}
