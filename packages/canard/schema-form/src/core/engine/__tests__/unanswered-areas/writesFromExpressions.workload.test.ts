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
 * @returns What the comparison with the same forms without the writes found, and how many writes were tried.
 */
function compareWrites(control: 'derived' | 'active') {
  const comparison = createPlayComparison();
  let writes = 0;
  for (const [answered, random] of listObjectForms()) {
    const called = callFromExpressions(answered, control, random);
    if (!called) continue;
    const form: Form = { ...called, schema: addUnrelatedFields(called.schema) };
    const play = playWithWrites(form, () => random.next() < 0.3);
    if (typeof play === 'string') continue;
    writes += play.writes;
    comparePlays(comparison, form, play.wanted, play.given);
  }
  return { ...comparison, writes };
}

it('shows the same when formulas write to the form they are read in', () => {
  const { different, failed, distinct, writes } = compareWrites('derived');
  expect(different).toEqual([]);
  expect(failed).toEqual({});
  expect(distinct.size).toBeGreaterThan(400);
  expect(writes).toBeGreaterThan(400);
});

/**
 * The engine refuses every condition that calls a function (`gate`), so no form is compared yet. When it opens them the
 * count fails, and takes a least number of forms and of writes as the formulas have.
 */
it('shows the same when conditions write to the form they are read in', () => {
  const { different, failed, distinct } = compareWrites('active');
  expect(different).toEqual([]);
  expect(failed).toEqual({});
  expect(distinct.size).toBe(0);
});
