// Frozen for judge W from src/core/engine/settle/solve/utils/view/readProjectedRawSource.ts at 544b08ba1.
import type { ModelValue } from '@/schema-form/core/engine/settle/types/modelData';
import { isPlainValueObject } from '../../../utils/readings/isPlainValueObject';
import type { DefaultRawSource } from '@/schema-form/core/engine/settle/solve/types/defaultProjection';

/**
 * Collect the raw stored children attached to an installed object envelope.
 * @param field - Stored raw facts of the default's recipient
 * @returns Source with its stored children, before value interpretation
 */
export const readProjectedRawSource = (field: DefaultRawSource): ModelValue => {
  if (!isPlainValueObject(field.held)) return field.held;
  if (!field.children) return field.held;
  const entries = Object.entries(field.held);
  for (const [token, child] of field.children) {
    const value = readProjectedRawSource(child);
    if (value !== undefined) entries.push([token, value]);
  }
  return Object.fromEntries(entries);
};
