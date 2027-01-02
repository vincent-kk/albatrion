import type { WalkedAround } from '../../types/graphAdmission';
import type { GateCoordinate } from '../../types/selection';
import { listGuardLists } from './listGuards/listGuardLists';

/**
 * List the conditions that decide what a walk over the open ways of an address gives, besides where the declarations around stand.
 * @param address - The ways and the contributions of the address.
 */
export const listGuards = (
  address: Pick<WalkedAround, 'walk' | 'contributions'>,
): readonly GateCoordinate[] => listGuardLists(address).flat();
