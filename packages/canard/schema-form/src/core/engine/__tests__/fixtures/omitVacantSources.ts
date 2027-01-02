import { isPlainObject } from '@winglet/common-utils/filter';

import { append } from '../step-reference/append';
import type { Reading, Value } from '../step-reference/types';

/**
 * Leave the sources of vacant leaf items out of a source. The step reference stores `null` for an item without a value,
 * while the engine stores what the caller supplied, so the two agree only outside these positions; tests that pin the
 * source of a vacant item write it out.
 * @param readings - The step reference's readings by address, which decide the vacant positions for both sides.
 * @param path - Address of the source.
 * @param source - A source of either side.
 * @returns The source with undefined at every vacant leaf item.
 */
export function omitVacantSources(
  readings: ReadonlyMap<string, Reading>,
  path: string,
  source: Value,
): Value {
  if (source === null) {
    const reading = readings.get(path);
    const parent = readings.get(path.slice(0, path.lastIndexOf('/')));
    const isItem = path !== '' && Array.isArray(parent?.value);
    return isItem && reading?.value === undefined && !reading?.isMisfit
      ? undefined
      : null;
  }
  if (Array.isArray(source))
    return source.map((entry, index) =>
      omitVacantSources(readings, append(path, String(index)), entry),
    );
  if (!isPlainObject<Record<string, unknown>>(source)) return source;
  return Object.fromEntries(
    Object.entries(source).map(([name, entry]) => [
      name,
      omitVacantSources(readings, append(path, name), entry),
    ]),
  );
}
