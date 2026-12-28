import { isArray } from '@winglet/common-utils/filter';

/** Encode an absent root and every vacant array position as the model does. */
export function spellOutput(value: unknown): unknown {
  if (value === undefined) return '~';
  return JSON.parse(
    JSON.stringify(value, (_, item) =>
      isArray(item)
        ? Array.from(item, (entry) => (entry === undefined ? '~' : entry))
        : item,
    ),
  );
}
