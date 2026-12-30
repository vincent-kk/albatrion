import type {
  BlueprintGate,
  SchemaFragment,
} from '../../../../../../structures/blueprint';

/**
 * Read the conditions of the first way that brings a fragment to its field.
 * @param fragments - The fragments with their ways, the first one first.
 * @param id - A fragment of the field.
 * @returns The conditions from the declaration of the field on; undefined below a definition that several ways bring, because the
 *   conditions of the field are those of all these ways.
 */
export function readFirstWay(
  fragments: readonly Pick<SchemaFragment, 'ways'>[],
  id: number,
): readonly BlueprintGate[] | undefined {
  const gates: BlueprintGate[] = [];
  let isInField = true;
  for (let at = id; ; ) {
    const { ways } = fragments[at];
    if (ways.length === 0) return gates;
    const [way] = ways;
    if (isInField) gates.unshift(...way.gates);
    // Every way of a property counts, and so does every one of what holds it.
    isInField &&= way.place?.[0] !== 0;
    if (!isInField && ways.length > 1) return undefined;
    at = way.holderId;
  }
}
