import { ValidationMode } from '../../types/state';

/**
 * Tell whether a form validates on its own when a value changes.
 * @param mode - Trigger bits of the form; an unset mode has none
 * @returns Whether the bits include `OnChange`, alone or combined
 */
export const isAutomaticValidation = (
  mode: ValidationMode | undefined,
): boolean =>
  ((mode ?? ValidationMode.None) & ValidationMode.OnChange) !== 0;
