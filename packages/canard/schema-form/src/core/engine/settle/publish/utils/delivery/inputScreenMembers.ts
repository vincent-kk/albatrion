import type { SettlementOutcome } from '../../../types/operation';
import type { PublishedReadings } from '../../../types/solvedState';

/** One completed member's observations, available until its containing chain closes. */
export interface InputScreenMember {
  /** Endpoint before the member ran. */
  readonly previous: PublishedReadings;
  /** Endpoint selected by the member. */
  readonly published: PublishedReadings;
  /** Address scopes and inverse source edits reported by the member. */
  readonly effects: NonNullable<
    Extract<SettlementOutcome, { kind: 'settled' }>['memberEffects']
  >;
}

/** Temporary member observations indexed by the publication that owns the chain. */
export const inputScreenMembers = new WeakMap<object, InputScreenMember[]>();
