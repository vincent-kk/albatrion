import type { FieldSource } from '../../types/sourceState';

/**
 * Check whether a source owns data apart from its binding.
 * @param source - An installed source slot
 * @returns Whether it contains a value, presence or array extent
 */
export function hasStoredContent(source: FieldSource): boolean {
  return (
    source.value !== undefined ||
    source.object !== undefined ||
    source.array !== undefined
  );
}
