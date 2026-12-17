import type { FieldNodeRecord } from '../../../../structures/record';

/**
 * Read the interaction lifetime used to discard deferred touched callbacks.
 * @param node - Live or retired occurrence whose lifetime is observed
 * @returns Its monotone counter, independent of event revisions
 */
export const readFieldNodeInteractionEpoch = <
  Self extends FieldNodeRecord<Self>,
>(
  node: Self,
): number => node.__interactionEpoch__;
