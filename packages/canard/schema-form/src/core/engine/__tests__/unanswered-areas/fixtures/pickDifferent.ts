import { isDeepStrictEqual } from 'node:util';

import { isArray } from '@winglet/common-utils/filter';

/**
 * Keep what a reading shows otherwise than another one, so that a report names the difference and not the whole form.
 * @param reading - A reading.
 * @param other - The reading it is compared with.
 * @returns The members that differ; of a list the first entry that does, or its length when it only ends elsewhere.
 */
export function pickDifferent(reading: object, other: object): object {
  const others = other as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(reading)
      .filter(([key, value]) => !isDeepStrictEqual(value, others[key]))
      .map(([key, value]) => {
        const against = others[key];
        if (!isArray(value) || !isArray(against)) return [key, value];
        const at = value.findIndex(
          (entry, index) => !isDeepStrictEqual(entry, against[index]),
        );
        return [key, at < 0 ? value.length : value[at]];
      }),
  );
}
