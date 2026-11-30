import type { SchemaInput } from '../../../types/analysis';
import type { BlueprintGate, BlueprintNode } from '../../../types/node';
import { createBlueprintGate } from '../gates/createBlueprintGate';
import { describeGate } from '../gates/describeGate';

/**
 * Index the gates entering through an edge by clause, keeping each clause's nearest occurrence.
 * The entering gates' hosts lie on one ancestor chain, so the longer host path is the nearer one.
 * @param inputs - Construction inputs of the edge
 * @returns Clause descriptor to the entering gate with the deepest host
 */
const indexNearestGates = (
  inputs: readonly SchemaInput[],
): Map<string, BlueprintGate> => {
  const nearest = new Map<string, BlueprintGate>();
  for (let index = 0; index < inputs.length; index++)
    for (let position = 0; position < inputs[index].gates.length; position++) {
      const gate = inputs[index].gates[position];
      const descriptor = describeGate(gate);
      const depth = nearest.get(descriptor)?.hostPath.length ?? -1;
      if (depth < gate.hostPath.length) nearest.set(descriptor, gate);
    }
  return nearest;
};

/**
 * Build the gates one edge carries into a template, for property, virtual and item edges alike.
 * A declaration's edge gates are its input's gates followed by the template's own gates rebound
 * to the edge path. Each template gate maps to one edge gate: an own gate to its rebound copy (the
 * same gate when the edge path is the template's own path), an inherited gate to the nearest
 * entering gate of the same clause (`MODEL.md` Templates: relative reads rebind at each occurrence).
 * @param child - Template the edge reaches, possibly shared with other edges
 * @param path - Edge address in the host's coordinates
 * @param inputs - Construction inputs of this edge, in the order the template's key lists them
 * @param declarationInputs - Template declaration id to the index of the input it was collected from
 * @returns Edge gates aligned with the template's declarations, and every template gate's edge gate;
 *   throws when a declaration has no input or an inherited gate's clause does not enter through the
 *   edge, both broken template key invariants
 */
export const bindEdgeGates = (
  child: BlueprintNode,
  path: string,
  inputs: readonly SchemaInput[],
  declarationInputs: ReadonlyMap<number, number>,
): {
  gates: BlueprintGate[][];
  templateGates: ReadonlyMap<BlueprintGate, BlueprintGate>;
} => {
  const nearest = indexNearestGates(inputs);
  const templateGates = new Map<BlueprintGate, BlueprintGate>();
  const gates: BlueprintGate[][] = [];
  for (let index = 0; index < child.declarations.length; index++) {
    const declaration = child.declarations[index];
    const input = inputs[declarationInputs.get(declaration.id) ?? -1];
    if (!input)
      throw new Error('A template declaration must come from an edge input');
    const carried = input.gates.slice();
    for (let position = 0; position < declaration.gates.length; position++) {
      const gate = declaration.gates[position];
      const isOwn = gate.hostPath === child.path;
      let edgeGate = templateGates.get(gate);
      if (!edgeGate) {
        edgeGate = !isOwn
          ? nearest.get(describeGate(gate))
          : path === child.path
            ? gate
            : createBlueprintGate({ ...gate, hostPath: path });
        if (!edgeGate)
          throw new Error('An inherited gate must enter through its edge');
        templateGates.set(gate, edgeGate);
      }
      if (isOwn) carried.push(edgeGate);
    }
    gates.push(carried);
  }
  return { gates, templateGates };
};
