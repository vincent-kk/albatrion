// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { ModelValue } from '../../../../../../../types/modelData';
import type { SourceReading } from '../../../../../../utils/source/readSelectedSourceValue/sourceReading';

/**
 * Produce the consumer's plain raw value with the selected channel's aliasing.
 * @param reading - Immutable binding of the source's selected container
 * @returns Fresh assembled containers with their original leaf references
 */
export function materializeSourceReading(reading: SourceReading): ModelValue {
  if (reading.kind === 'value') return reading.value;
  if (reading.kind === 'array')
    return reading.positions.map(materializeSourceReading);
  const entries = Object.entries(reading.source);
  for (const [name, child] of reading.properties) {
    const value = materializeSourceReading(child);
    if (value !== undefined) entries.push([name, value]);
  }
  return Object.fromEntries(entries);
}
