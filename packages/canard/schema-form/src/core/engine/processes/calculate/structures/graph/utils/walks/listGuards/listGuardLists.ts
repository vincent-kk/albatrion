import type { WalkedAround } from '../../../types/graphAdmission';
import type { GateCoordinate } from '../../../types/selection';

/**
 * List the lists of conditions that a walk over the open ways of an address asks as a whole: those of each contribution, of each way
 * and of each declaration that is asked for its children.
 * @param address - The ways and the contributions of the address.
 */
export const listGuardLists = ({
  walk: { ways, askedGates },
  contributions,
}: Pick<WalkedAround, 'walk' | 'contributions'>): readonly (readonly GateCoordinate[])[] => [
  ...contributions.map(({ guards }) => guards),
  ...ways.flat().map(({ guards }) => guards),
  ...[...(askedGates?.values() ?? [])].flatMap((guards) => (guards ? [guards] : [])),
];
