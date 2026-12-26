import { isDeepStrictEqual } from 'node:util';
import { expect, it } from 'vitest';

import { callFromExpressions } from './fixtures/callFromExpressions';
import { comparePlays, createPlayComparison } from './fixtures/comparePlays';
import { listObjectForms } from './fixtures/listObjectForms';
import type { Form } from './fixtures/playForm';
import { playWithWrites } from './fixtures/playWithWrites';
import { addUnrelatedFields } from './fixtures/unrelatedData';

/**
 * Let the expressions of every form write to it.
 * @param control - Which expressions write.
 * @returns What the comparison with the same forms without the writes found, how many addresses the inputs wrote to, and
 *   the forms that did not report each of them.
 */
function compareWrites(control: 'derived' | 'active') {
  const comparison = createPlayComparison();
  const unreported: string[] = [];
  let writes = 0;
  for (const [answered, random] of listObjectForms()) {
    const called = callFromExpressions(answered, control, random);
    if (!called) continue;
    const form: Form = { ...called, schema: addUnrelatedFields(called.schema) };
    const play = playWithWrites(form, () => random.next() < 0.3);
    if (typeof play === 'string') continue;
    writes += play.written.flat().length;
    if (!isDeepStrictEqual(play.reported, play.written))
      unreported.push(String(form.name));
    comparePlays(comparison, form, play.wanted, play.given);
  }
  return { ...comparison, writes, unreported };
}

it('shows the same when formulas write to the form they are read in', () => {
  const { different, failed, distinct, writes, unreported } =
    compareWrites('derived');
  expect(different).toEqual([]);
  expect(failed).toEqual({});
  expect(unreported).toEqual([]);
  expect({ forms: distinct.size, writes }).toEqual({ forms: 520, writes: 515 });
});

/**
 * The engine refuses every condition that calls a function (`gate`), so no form is compared yet. When it opens them the
 * count fails, and takes the number of forms and of writes as the formulas have.
 */
it('shows the same when conditions write to the form they are read in', () => {
  const { different, failed, distinct, unreported } = compareWrites('active');
  expect(different).toEqual([]);
  expect(failed).toEqual({});
  expect(unreported).toEqual([]);
  expect(distinct.size).toBe(0);
});
