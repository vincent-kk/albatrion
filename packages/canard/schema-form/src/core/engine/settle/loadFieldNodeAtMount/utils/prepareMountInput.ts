import type { WriteOption } from '../../../types/value';
import type { SettlementInput } from '../../types/operation';

/**
 * Prepare the whole-form scope of a mount's caller-supplied value.
 * @param value - Initial raw data before any interpretation or protected fill
 * @param option - Mount's automatic-write flags
 * @returns One load request whose sources the operation will install
 */
export function prepareMountInput(
  value: unknown,
  option: WriteOption,
): Extract<SettlementInput, { kind: 'load' }> {
  return { kind: 'load', scope: 'mount', value, option };
}
