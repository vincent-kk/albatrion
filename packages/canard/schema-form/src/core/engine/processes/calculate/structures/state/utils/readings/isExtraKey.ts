import type { FormReading } from '../../types/formReading';

/**
 * Tell whether a key of an object's stored record belongs to the object itself, so its value appears in the output
 * beside the fields. A divided record holds nothing else. A record stored as it was loaded still holds the portions of
 * every declared name, which belong to the fields.
 * @param state - The state; reads which records are divided.
 * @param id - The object occurrence.
 * @param record - Its stored record.
 * @param key - An own enumerable key of `record`.
 * @returns True when the object owns the key and it holds a value.
 */
export function isExtraKey(
  state: Pick<
    FormReading,
    'ownRecords' | 'template' | 'local' | 'contentTemplate' | 'contentLocal'
  >,
  id: number,
  record: Readonly<Record<string, unknown>>,
  key: string,
): boolean {
  if (record[key] === undefined) return false;
  return (
    state.ownRecords.has(record) ||
    !state.contentTemplate[id].childByKey[state.contentLocal[id]]!.has(key)
  );
}
