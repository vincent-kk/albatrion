import { WriteOption } from '../../../../types/value';

/**
 * Resolve the call's temporary override before evaluating any declarations.
 * @param option - Flags of this caller operation
 * @param fallback - Effective mounted default
 * @returns Whether automatic writers are held for this input
 */
export function isAutomaticDisabled(
  option: WriteOption,
  fallback: boolean,
): boolean {
  if (option & WriteOption.DisableAutomaticWrites) return true;
  if (option & WriteOption.EnableAutomaticWrites) return false;
  return fallback;
}
