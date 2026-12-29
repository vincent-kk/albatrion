import type { BlueprintGate } from '../../../../../../../structures/blueprint';

/** Tell whether two conditions of one field are the same one, whatever they ask of it. */
const isSameCondition = (left: BlueprintGate, right: BlueprintGate): boolean =>
  left.kind === right.kind &&
  left.schemaPath === right.schemaPath &&
  left.hostEdges.join() === right.hostEdges.join();

/**
 * Add conditions to a list whose conditions all hold.
 * @param held - The list.
 * @param asked - The conditions to add, of the same field. One the list has already is left out.
 * @returns The joined list, or undefined when two conditions contradict each other.
 */
export function joinGates(
  held: readonly BlueprintGate[],
  asked: readonly BlueprintGate[],
): readonly BlueprintGate[] | undefined {
  const joined = [...held];
  for (const gate of asked) {
    const known = joined.find((other) => isSameCondition(other, gate));
    if (!known) joined.push(gate);
    else if (!known.isNegated !== !gate.isNegated) return undefined;
  }
  return joined.length === held.length ? held : joined;
}
