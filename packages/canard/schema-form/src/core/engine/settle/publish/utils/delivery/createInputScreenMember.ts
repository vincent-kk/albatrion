import type { SettlementOutcome } from '../../../types/operation';
import type { InputScreenMember } from '../../types/inputScreen';

/**
 * Open the input screen observations that publication fills while visiting fields.
 * @param effects - Address scopes and inverse raw edits selected by the operation
 * @returns A member ready to collect changed readings, entries and exits
 */
export function createInputScreenMember(
  effects: NonNullable<
    Extract<SettlementOutcome, { kind: 'settled' }>['memberEffects']
  >,
): InputScreenMember {
  return {
    addressedWrites: effects.addressedWrites,
    previousSources: effects.previousSources,
    previousFields: new Map(),
    changedValues: new Set(),
  };
}
