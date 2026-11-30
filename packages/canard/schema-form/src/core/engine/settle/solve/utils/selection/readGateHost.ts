import {
  parsePointerSegments,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

import type { BlueprintGate } from '../../../../blueprint';
import type { BoundDeclaration, GateFrame } from '../../types/boundDeclaration';
import { isAtOrBelow } from './isAtOrBelow';

/**
 * Carry a clause across the edge that reached a frame, from the template's coordinates to its host's.
 * A clause that is not a gate of the template is hosted at the template's own position when the
 * host added it to the template's input (a `controls.fields` entry's gate).
 * @param frame - Occurrence whose referring edge the clause crosses
 * @param gate - Clause in the coordinates of the template that edge reaches
 * @returns The clause in the host's coordinates (unchanged at a frame no edge reached: the root or a
 *   virtual group), or undefined when the frame's occurrence is its host; throws when the clause is
 *   neither a gate of the template nor hosted at the template's position
 */
const carryGate = (
  frame: GateFrame,
  gate: BlueprintGate,
): BlueprintGate | undefined => {
  const entry = frame.entry;
  if (!entry) return gate;
  const carried = entry.templateGates.get(gate);
  if (carried) return carried;
  if (gate.hostPath === entry.node.path) return undefined;
  throw new Error('A gate must belong to the template its edge reaches');
};

/**
 * Resolve an inherited clause through the edges that bring it into the projection.
 * A frame's addresses and its declarations' gates share its edge's coordinates: the host's for a
 * property or virtual edge, the template's own for an array item edge (`isTemplateBound`).
 * @param gate - Authored condition from the target's declaration
 * @param declaration - Target contribution and its projection ancestry
 * @param target - Concrete pointer of that contribution
 * @returns The concrete pointer that anchors the condition's reads
 */
export const readGateHost = (
  gate: BlueprintGate,
  declaration: BoundDeclaration,
  target: string,
): string => {
  let referred = gate;
  let frame = declaration.frame;
  while (frame) {
    if (frame.addresses.has(referred.hostPath)) return frame.pointer;
    const left = frame.entry?.isTemplateBound
      ? carryGate(frame, referred)
      : referred;
    if (!left) return frame.pointer;
    referred = left;
    frame = frame.parent;
    if (!frame || frame.entry?.isTemplateBound) continue;
    const arrived = carryGate(frame, referred);
    if (!arrived) return frame.pointer;
    referred = arrived;
  }
  if (!isAtOrBelow(referred.hostPath, declaration.path))
    return referred.hostPath;
  const climbs =
    parsePointerSegments(declaration.path).length -
    parsePointerSegments(referred.hostPath).length;
  let host = target;
  for (let level = 0; level < climbs; level++)
    host = resolvePointer(host, '..');
  return host;
};
