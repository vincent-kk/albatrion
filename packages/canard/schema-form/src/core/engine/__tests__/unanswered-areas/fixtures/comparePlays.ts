import { isDeepStrictEqual } from 'node:util';

import type { InputReading } from './playForm';

/** What the comparison of many pairs of forms found. */
export interface PlayComparison {
  /** The compared forms, each once. */
  readonly distinct: Set<string>;
  /** The first difference of each pair that has any. */
  readonly different: string[];
  /** The inputs that failed in the form to agree with, by the name of the pair. */
  readonly failed: Record<string, string>;
}

/** Create an empty comparison. */
export const createPlayComparison = (): PlayComparison => ({
  distinct: new Set(),
  different: [],
  failed: {},
});

/**
 * Compare what two forms showed after each input: the error that ended it, its reports, every value and the
 * output.
 * @param comparison - Gains the form and what was found.
 * @param form - The form that was changed or played another way, with its name.
 * @param wanted - The readings of the form it has to agree with.
 * @param given - Its readings.
 */
export function comparePlays(
  { distinct, different, failed }: PlayComparison,
  { name, ...form }: { readonly name: number | string },
  wanted: readonly InputReading[],
  given: readonly InputReading[],
): void {
  distinct.add(JSON.stringify(form));
  const at = wanted.findIndex(
    (reading, index) => !isDeepStrictEqual(given[index], reading),
  );
  if (at >= 0)
    different.push(
      [
        name,
        'input',
        at,
        JSON.stringify(given[at]),
        'for',
        JSON.stringify(wanted[at]),
      ].join(' '),
    );
  const failures = wanted.flatMap(({ failure }, index) =>
    failure ? ['input ' + index + ' ' + failure] : [],
  );
  if (failures.length) failed[name] = failures.join(', ');
}
