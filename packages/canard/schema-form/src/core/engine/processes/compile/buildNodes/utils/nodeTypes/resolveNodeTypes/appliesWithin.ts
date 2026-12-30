import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import { impliesNeeds } from '../../../../../../foundations/utils/conditions/impliesNeeds';
import { readStrategyGates } from '../readStrategyCapability/readStrategyGates';

/**
 * Tell whether a declaration applies whenever another one does: what it asks is among what the other asks. Conditions are
 * compared by what they ask, because two definitions that the same ways bring have a joined condition each.
 * @param each - The declaration.
 * @param other - The other one.
 */
export function appliesWithin(
  each: Pick<PropertyDeclaration, 'gates'>,
  other: Pick<PropertyDeclaration, 'gates'>,
): boolean {
  if (each.gates.every((gate) => other.gates.includes(gate))) return true;
  const asked = readStrategyGates(each.gates);
  const known = readStrategyGates(other.gates);
  return !!asked && !!known && impliesNeeds(known, asked);
}
