import { trimmedArrays } from '../cache/valueMemos';
import { isTrimmedItem } from './isTrimmedItem';

/**
 * Trim the trailing run of empty items without mutation, with one rule for branch and terminal arrays.
 * The prefix given before is given again only while it still holds the items: a consumer may have written into it.
 * @param value - Assembled branch local or terminal source whose empty suffix is omitted (`isTrimmedItem`)
 * @returns Original array when its last item is not empty, otherwise a memoized copied prefix
 */
export const omitTrailingEmptyArray = (
  value: readonly unknown[],
): readonly unknown[] => {
  let end = value.length;
  while (end > 0 && isTrimmedItem(value[end - 1])) end--;
  if (end === value.length) return value;
  const cached = trimmedArrays.get(value);
  if (cached?.end === end && cached.result.length === end) {
    let unchanged = true;
    for (let index = 0; index < cached.result.length; index++)
      if (!Object.is(cached.result[index], value[index])) {
        unchanged = false;
        break;
      }
    if (unchanged) return cached.result;
  }
  const result = value.slice(0, end);
  trimmedArrays.set(value, { end, result });
  return result;
};
