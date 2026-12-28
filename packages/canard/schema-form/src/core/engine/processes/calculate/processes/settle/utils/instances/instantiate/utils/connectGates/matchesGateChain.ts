import type { GateChain } from '../../../../../../../structures/graph/types/graphAdmission';

/**
 * Compare a condition and its prerequisites from the inside out.
 * @param actual - A decision at the ancestor slot, possibly entered through more conditions.
 * @param required - The chain in the first compiled instance.
 * @returns Whether every required site, kind, relative distance and polarity matches.
 */
export function matchesGateChain(actual: GateChain, required: GateChain): boolean {
  if (actual[0] !== required[0] || actual[1] !== required[1] || actual[2] !== required[2])
    return false;
  return required[3].every(([negated, chain], index) => {
    const candidate = actual[3][index];
    return candidate?.[0] === negated && matchesGateChain(candidate[1], chain);
  });
}
