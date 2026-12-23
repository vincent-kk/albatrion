import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';

const OUTPUT_OPTIONS = ['omitEmpty', 'omitTrailingEmpty'] as const;

/**
 * Read the options that decide which empty values a field's output keeps.
 * @param options - The authored `options` of one contribution.
 * @returns The authored options. One authored as `undefined` is kept as such: it takes back what an earlier declaration
 *   states.
 */
export function readOutputOptions(
  options: Readonly<Record<string, unknown>>,
): Pick<ContributionInput, (typeof OUTPUT_OPTIONS)[number]> {
  const read: { [Name in (typeof OUTPUT_OPTIONS)[number]]?: boolean } = {};
  for (const name of OUTPUT_OPTIONS) {
    const value = options[name];
    if (typeof value === 'boolean') read[name] = value;
    else if (value === undefined && hasOwnProperty(options, name))
      read[name] = undefined;
  }
  return read;
}
