import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';

import { divideForms } from '../fixtures/divideForms';
import { callFromExpressions } from './fixtures/callFromExpressions';
import { comparePlays, createPlayComparison } from './fixtures/comparePlays';
import { listObjectForms } from './fixtures/listObjectForms';
import type { Form } from './fixtures/playForm';
import { playWithWrites } from './fixtures/playWithWrites';
import { addUnrelatedFields } from './fixtures/unrelatedData';

/**
 * Which expressions write, with the number of forms compared and of addresses the inputs wrote to. A condition of a row that asks
 * the outside is evaluated by the row and by its list, which shows the next row (`ABSENT_ROWS`).
 */
const WRITERS = [
  ['formulas', 'derived', { forms: 1017, writes: 860 }],
  ['conditions', 'active', { forms: 4396, writes: 7093 }],
] as const;

describe.each(WRITERS)('%s that write', (_, control, counts) => {
  const { parts, names, judged } = divideForms(listObjectForms());
  const comparison = createPlayComparison();
  let writes = 0;

  it.each(parts)(
    'show the same in the form they are read in, from %s on',
    (_first, part) => {
      const unreported: string[] = [];
      for (const { form: answered, random } of part) {
        const called = callFromExpressions(answered, control, random);
        if (!called) continue;
        const form: Form = {
          ...called,
          schema: addUnrelatedFields(called.schema),
        };
        const play = playWithWrites(form, () => random.next() < 0.3);
        if (typeof play === 'string') continue;
        writes += play.written.flat().length;
        if (!isDeepStrictEqual(play.reported, play.written))
          unreported.push(String(form.name));
        comparePlays(comparison, form, play.wanted, play.given);
      }
      // Taken out, so that the next part reports only its own.
      expect(comparison.different.splice(0)).toEqual([]);
      expect(unreported).toEqual([]);
    },
  );

  /** Counted by the tests above, so it holds only when all of them run. */
  it('are put into every form once', () => {
    const { failed, distinct } = comparison;
    expect(judged).toEqual(names);
    expect(failed).toEqual({});
    expect({ forms: distinct.size, writes }).toEqual(counts);
  });
});
