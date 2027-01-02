import { isPlainObject } from '@winglet/common-utils/filter';

import { append } from '../step-reference/append';
import type { Reading, Value } from '../step-reference/types';

/** The two composed channels of a reading. */
type Channel = 'value' | 'output';

/**
 * Restate the readings of the step reference under the rule for array items (scenes `omit-array-items`,
 * `omit-item-by-reference`, `push-string-item` and `insert-before-vacancy`): an item keeps its empty string, and an
 * item without a value of its own, or with a source its kind cannot read (`mismatched-object-item`), leaves its
 * position undefined where the step reference fills it with `null`, `{}` or `[]`. An object or an array below the root
 * without such a value reads undefined as well (scene `absent-containers`). Every other reading stays as the step
 * reference computed it. The stored sources are not restated.
 * @param readings - The step reference's readings by address.
 * @returns New readings with the values and outputs of items, and of every container above them, restated.
 */
export function restateVacantItems(
  readings: ReadonlyMap<string, Reading>,
): Map<string, Reading> {
  const compose = (path: string, value: Value, channel: Channel): Value => {
    if (Array.isArray(value))
      return value.map((entry, index) => {
        const at = append(path, String(index));
        const item = readings.get(at);
        return item === undefined ? entry : readItem(at, item, channel);
      });
    if (!isPlainObject<Record<string, unknown>>(value)) return value;
    return Object.fromEntries(
      Object.entries(value).map(([name, entry]) => [
        name,
        compose(append(path, name), entry, channel),
      ]),
    );
  };
  const readItem = (path: string, item: Reading, channel: Channel): Value => {
    if (!item.isLive) return undefined;
    if (item.value === '')
      return channel === 'output' && item.omitEmpty === true ? undefined : '';
    if (item.value === undefined) return undefined;
    const composed = compose(path, item[channel], channel);
    return isVacant(item, composed) ? undefined : composed;
  };
  return new Map(
    [...readings].map(([path, reading]) => {
      const parent = readings.get(path.slice(0, path.lastIndexOf('/')));
      const isItem = path !== '' && Array.isArray(parent?.value);
      const read = (channel: Channel) => {
        if (isItem) return readItem(path, reading, channel);
        const composed = compose(path, reading[channel], channel);
        return path !== '' && isVacant(reading, composed)
          ? undefined
          : composed;
      };
      return [
        path,
        { ...reading, value: read('value'), output: read('output') },
      ];
    }),
  );
}

/** Tell whether a container without a source its kind can read composes nothing. */
function isVacant({ keptSource, isMisfit }: Reading, composed: Value): boolean {
  const hasOwnReading = keptSource !== undefined && !isMisfit;
  return !hasOwnReading && isEmptyContainer(composed);
}

/** Tell whether a composed container holds nothing. */
function isEmptyContainer(value: Value): boolean {
  if (Array.isArray(value)) return value.length === 0;
  return isPlainObject(value) && Object.keys(value).length === 0;
}
