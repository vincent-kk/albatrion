import type { FieldReading } from '../../../types/solvedState';
import { LocalReadingContext } from './LocalReadingContext';

/**
 * Keep a scalar reading's local schema and address without anchoring a root version.
 * @param reading - Newly collected scalar without attachments or reaction work
 * @returns Same payload with a context rebound by the requesting checkpoint view
 */
export function retainLocalReading(reading: FieldReading): FieldReading {
  const { dataPath, schemaPath, jsonSchema } = reading.context;
  return Object.assign(reading, {
    context: new LocalReadingContext(dataPath, schemaPath, jsonSchema, reading.parent),
  });
}
