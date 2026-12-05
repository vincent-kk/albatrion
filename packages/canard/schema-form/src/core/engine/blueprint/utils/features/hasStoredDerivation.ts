import { isPlainObject } from '@winglet/common-utils/filter';

/**
 * Recognize an authored formula independently of selection.
 * @param controls - Authored controls envelope, if present.
 * @returns Whether the envelope supplies a derived rule.
 */
export function hasStoredDerivation(controls: unknown): boolean {
  return isPlainObject(controls) && controls.derived !== undefined;
}
