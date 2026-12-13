import type { GateInput } from '../../../../../../types/engineContract/formInput';

/**
 * Identify a condition by its authored address, condition shape, resolved host and raw target.
 * @param gate - The condition's input, before contribution polarity.
 * @param host - The resolved host's address.
 * @param rawTarget - The raw target's local address, or -1.
 * @returns The condition's identity within its graph.
 */
export function gateIdentity(gate: GateInput, host: number, rawTarget: number): string {
  const { condition, schemaPath } = gate;
  const shape = 'expression' in condition ? 'expression' : 'property' in condition ? 'discriminator' : 'guarded' in condition ? 'guard' : 'literal';
  return JSON.stringify([schemaPath, shape, host, rawTarget]);
}
