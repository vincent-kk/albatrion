import type { WalkedAround } from '../../types/graphAdmission';
import type { GateCoordinate } from '../../types/selection';

/**
 * List the conditions that decide what a walk over the open ways of an address gives, besides where the declarations around stand.
 * @param address - The ways and the contributions of the address.
 */
export const listGuards = ({
  walk: { ways, asked },
  contributions,
}: Pick<WalkedAround, 'walk' | 'contributions'>): readonly GateCoordinate[] => [
  ...contributions.flatMap(({ guards }) => guards),
  ...ways.flat().flatMap(({ guards }) => guards),
  ...[...(asked?.values() ?? [])].flatMap((gates) => gates ?? []),
];
