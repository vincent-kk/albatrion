import { isArray } from '@winglet/common-utils/filter';

/**
 * Enumerate strictly smaller values, removing containers' elements before
 * descending to simplify elements and leaves.
 * @param value - One generated model value
 * @returns Smaller values in deterministic order
 */
export function* smallerReplayValues(value: unknown): Iterable<unknown> {
  if (typeof value === 'number' && value !== 0) {
    yield 0;
    if (Math.abs(value) > 1) yield Math.sign(value);
  } else if (typeof value === 'string' && value.length) {
    yield '';
    if (value.length > 1) yield value[0];
  } else if (value === true) yield false;
  else if (isArray(value)) {
    if (value.length) yield [];
    for (const [index, item] of value.entries()) {
      yield value.filter((_, at) => at !== index);
      for (const replacement of smallerReplayValues(item))
        yield value.map((current, at) => at === index ? replacement : current);
    }
  } else if (value && typeof value === 'object') {
    const entries = Object.entries(value);
    if (entries.length) yield {};
    for (const [name, item] of entries) {
      yield Object.fromEntries(entries.filter(([key]) => key !== name));
      for (const replacement of smallerReplayValues(item)) yield { ...value, [name]: replacement };
    }
  }
}
