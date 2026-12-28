import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import { describeGate } from './describeGate';

/**
 * Share a decision only when the same prerequisites enable it at the same host.
 * @param gate - The condition's input, before contribution polarity.
 * @param host - The resolved host's address, or zero when the registry already separates hosts.
 * @returns The condition's identity within its graph.
 */
export function gateIdentity(gate: GateInput, host = 0): string {
  return JSON.stringify(describeGate(gate, host));
}
