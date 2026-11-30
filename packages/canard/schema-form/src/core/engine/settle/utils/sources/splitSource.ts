import type { FieldSource } from '../../types/sourceState';

/**
 * Return the channels of a split binding, leaving terminal payloads behind.
 * @param source - Existing or empty source slot
 * @returns Independent presence and array extent with the raw binding
 */
export function splitSource(
  source: FieldSource,
): Extract<FieldSource, { storage: 'split' }> {
  if (source.storage === 'split') return source;
  return { ...source, storage: 'split', value: undefined };
}
