import { listGates } from '../../../../../structures/blueprint';
import {
  JSONPointer as $,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import type {
  Blueprint,
  PropertyDeclaration,
} from '../../../../../structures/blueprint';

/** One authored gate rebound by following a fixed number of live parent links. */
interface DeclarationEvidence {
  /** Parent links from the selected declaration to the gate's host. */
  distance: number;
  /** The authored address of the gate. */
  gatePath: string;
  /** Owning branch path, with an active-control suffix removed. */
  schemaPath: string;
}

/**
 * Prepare the immutable part of declaration-to-host binding once per routing pass.
 * @param blueprint - Declaration origins, including host-specific reference entries.
 * @returns Gate evidence indexed by selected declaration identity
 */
export const prepareDeclarationEvidence = (
  blueprint: Blueprint,
): ReadonlyMap<number, readonly DeclarationEvidence[]> => {
  const declarations = new Map<number, PropertyDeclaration>();
  /** A copy at the root of a shared template has answers for its conditions; the original keeps the evidence. */
  const keep = (declaration: PropertyDeclaration) => {
    if (
      !declarations.has(declaration.id) ||
      !declaration.gates.some(({ answer }) => answer)
    )
      declarations.set(declaration.id, declaration);
  };
  for (const node of blueprint.nodes) {
    node.declarations.forEach(keep);
    for (const entry of node.childEntries) entry.declarations.forEach(keep);
  }
  const evidence = new Map<number, readonly DeclarationEvidence[]>();
  for (const declaration of declarations.values()) {
    const bindings: DeclarationEvidence[] = [];
    for (const gate of listGates(declaration.gates)) {
      // The place of a template holds the evidence for the conditions around it.
      if (gate.answer) continue;
      bindings.push({
        distance: gate.hostEdges.length,
        gatePath: gate.schemaPath,
        schemaPath:
          gate.kind === CONTROL_KEY.active
            ? resolvePointer(
                resolvePointer(gate.schemaPath, $.Parent),
                $.Parent,
              )
            : gate.schemaPath,
      });
    }
    if (bindings.length) evidence.set(declaration.id, bindings);
  }
  return evidence;
};
