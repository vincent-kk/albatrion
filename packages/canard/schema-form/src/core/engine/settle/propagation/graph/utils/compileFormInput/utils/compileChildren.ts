import type { EdgeInput } from '../../../../../types/engineContract/formInput';
import { K_ARRAY } from '../../../../../utils/kinds/kindBits';
import type { CompileUnit, PendingArray } from '../../../../types/compileUnit';

/**
 * Compile the children of an object field in layout order (MODEL 84: one field per address). Refuses an array layout
 * under an object and two edges of one name.
 * @param unit - The unit being compiled.
 * @param edge - The object field's edge.
 * @param id - The object field's occurrence.
 * @param required - The names the object field requires.
 * @param pending - Collects the array fields whose templates are still to compile.
 * @param compileChild - Compiles one child and its subtree (`compileField`, passed in so the two files import one way).
 * @param owners - Candidate edges offering the object layout.
 * @returns The short name of the first unsupported feature below, or undefined.
 */
export function compileChildren(
  unit: CompileUnit,
  edge: EdgeInput,
  id: number,
  required: readonly string[] | undefined,
  pending: PendingArray[],
  compileChild: (
    unit: CompileUnit,
    edge: EdgeInput,
    parent: number,
    required: readonly string[] | undefined,
    pending: PendingArray[],
    candidates?: readonly EdgeInput[],
  ) => string | undefined,
  owners: readonly EdgeInput[] = [edge],
): string | undefined {
  const layouts = owners.map((owner) => owner.layout());
  if (
    (unit.graph.accept[id] & K_ARRAY) === 0 &&
    layouts.some((layout) => layout.prefix.length || layout.items)
  )
    return 'array';
  const byName = new Map<string, EdgeInput[]>();
  for (const layout of layouts)
    for (const child of layout.properties) {
      const key = String(child.name);
      const candidates = byName.get(key);
      if (candidates) {
        if (!candidates.includes(child)) candidates.push(child);
      } else byName.set(key, [child]);
    }
  for (const candidates of byName.values()) {
    if (!unit.directGates && candidates.length > 1) return 'severalBindings';
    if (
      candidates[0].kind === 'virtual' &&
      required?.includes(String(candidates[0].name))
    )
      return 'virtualGroup';
    const feature = compileChild(
      unit,
      candidates[0],
      id,
      required,
      pending,
      candidates,
    );
    if (feature !== undefined) return feature;
  }
  const graph = unit.graph;
  for (const group of graph.groups[id]) {
    for (const name of graph.members[group]!) {
      const member = graph.childByKey[id]!.get(name)?.[0];
      if (member === undefined || graph.members[member] !== null)
        return 'virtualGroup';
      graph.memberGroups[member].push(group);
    }
  }
  return undefined;
}
