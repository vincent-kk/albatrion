import { setDataProperty } from '@winglet/common-utils/object';

import type { ModelValue } from '../../../../types/modelData';
import type { SourceReading } from './sourceReading';

/**
 * Produce the consumer's plain raw value with the selected channel's aliasing.
 * @param reading - Immutable binding of the source's selected container
 * @returns Fresh assembled containers with their original leaf references
 */
export function materializeSourceReading(reading: SourceReading): ModelValue {
  if (reading.kind === 'value') return reading.value;
  if (reading.kind === 'array')
    return reading.positions.map(materializeSourceReading);
  const output: Record<string, ModelValue> = {};
  for (const name of Object.keys(reading.source))
    writeSourceProperty(output, name, reading.source[name]);
  for (const [name, child] of reading.properties) {
    const value = materializeSourceReading(child);
    if (value !== undefined) writeSourceProperty(output, name, value);
  }
  return output;
}

/**
 * Write a raw JSON name in enumeration order, including names inherited by plain objects.
 * @param output - Fresh object owned by the materializer
 * @param name - Key supplied by the held source or an installed child
 * @param value - Value for this consumer's reconstructed reading
 */
function writeSourceProperty(output: Record<string, ModelValue>, name: string, value: ModelValue): void {
  if (name in Object.prototype) setDataProperty(output, name, value);
  else output[name] = value;
}
