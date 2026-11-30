import {
  parsePointerSegments,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

import type { BlueprintChildEntry, BlueprintGate } from '../../../../blueprint';
import type { BoundDeclaration } from '../../types/boundDeclaration';
import { isAtOrBelow } from './isAtOrBelow';

/**
 * Follow a template gate through the declaration slot on its referring edge.
 * @param entry - Edge whose bindings preserve the template declaration and inherited gate order
 * @param gate - Clause carried by a descendant of the template
 * @returns The same clause in the referring edge's authored coordinates
 */
const readReferringGate = (entry: BlueprintChildEntry, gate: BlueprintGate) => {
  for (const [index, declaration] of entry.node.declarations.entries()) {
    const gateIndex = declaration.gates.indexOf(gate);
    const referred = entry.declarations[index].gates[gateIndex];
    if (referred?.schemaPath !== gate.schemaPath) continue;
    if (referred.isNegated === gate.isNegated) return referred;
  }
  return gate;
};

/**
 * Resolve an inherited clause through the edges that bring it into the projection.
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
    frame = frame.parent;
    if (frame?.entry) referred = readReferringGate(frame.entry, referred);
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
