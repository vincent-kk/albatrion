import { impliesOneOf } from '../../../../../../foundations/utils/conditions/impliesOneOf';
import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import { readStrategyGates } from '../readStrategyCapability/readStrategyGates';

/** What the question reads of a declaration. */
type Conditioned = Pick<PropertyDeclaration, 'gates'>;

/**
 * Tell whether one of several declarations applies whenever another one does (`impliesOneOf`). Conditions are compared by what they
 * ask, because two definitions that the same ways bring have a joined condition each.
 * @param declaration - The other one.
 * @param list - The declarations one of which is needed.
 */
export function appliesWithOneOf(
  { gates }: Conditioned,
  list: readonly Conditioned[],
): boolean {
  if (list.some((each) => each.gates.every((gate) => gates.includes(gate))))
    return true;
  const known = readStrategyGates(gates);
  return (
    known !== undefined &&
    impliesOneOf(
      known,
      list.flatMap((each) => readStrategyGates(each.gates) ?? []),
    )
  );
}
