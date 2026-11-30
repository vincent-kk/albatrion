import type { SettlementInput } from '../../../types/operation';

/**
 * Read the option word from the corresponding caller channel.
 * @param input - One normalized settlement input
 * @returns Bit flags authored for its public entry
 */
export function operationOptions(input: SettlementInput) {
  return input.kind === 'write' ? input.write.origin.option : input.option;
}
