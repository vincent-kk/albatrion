import {
  type BlueprintGate,
  type GateWays,
  describeGate,
  joinGates,
} from '../../../../../../../../structures/blueprint';
import type { Admission } from '../../../../../../types/verdict';

/**
 * Join what several ways ask, of which one has to be open.
 * @param known - The joined conditions (`joinGates`).
 * @param schemaPath - The authored address of the declaration.
 * @param ways - What each way asks.
 * @returns What they ask together; what the alternatives around all of them ask alike stays apart. Undefined without a way.
 */
export function joinAdmissions(
  known: Map<string, GateWays>,
  schemaPath: string,
  ways: readonly Admission[],
): Admission | undefined {
  if (ways.length < 2) return ways[0];
  const [{ askedGates }] = ways;
  const isAlike = ways.every((way) => nameList(way.askedGates) === nameList(askedGates));
  const lists = ways.map((way) =>
    isAlike ? way.held : [...way.held, ...way.askedGates],
  );
  return {
    held: joinGates(known, schemaPath, lists),
    askedGates: isAlike ? askedGates : [],
  };
}

/** Name a list of conditions so that lists of equal ones in one order have one name. */
const nameList = (gates: readonly BlueprintGate[]): string =>
  JSON.stringify(gates.map(describeGate));
