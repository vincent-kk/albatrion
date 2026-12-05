// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { ModelValue } from '../../../../../../types/modelData';
import { isPlainValueObject } from '../../../../../../utils/readings/isPlainValueObject';
import type { DefaultRawSource } from '../../../../../types/defaultProjection';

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
