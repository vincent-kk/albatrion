import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { divideForms } from '../fixtures/divideForms';
import { addArrayDefaults } from './fixtures/addArrayDefaults';
import { addUnrelatedData, mergeRootWrites } from './fixtures/addUnrelatedData';
import { comparePlays, createPlayComparison } from './fixtures/comparePlays';
import { listObjectForms } from './fixtures/listObjectForms';
import { playForm } from './fixtures/playForm';
import { omitUnrelated } from './fixtures/unrelatedData';

/**
 * The changed form of `rows 231` shows a default row whose fragment hides the `m` it is applied by, which never settles.
 * The model answers no form with default rows; it does not settle that row written as the initial value either.
 */
const ENDLESS = {
  'rows 231': 'input 3 ' + FormErrorCode.BudgetExceeded,
};

/** Pairs that open on one side only, for the reason `unrelatedData.workload.test.ts` gives. */
const REFUSED = {
  'opens | controls.inject': 2,
  'overlay | opens': 1,
};

const { parts, names, judged } = divideForms(listObjectForms());
const comparison = createPlayComparison();

it.each(parts)(
  'gives arrays the same default rows with fields and data no expression reads, from %s on',
  (_first, part) => {
    for (const { form: answered, random } of part) {
      const form = addArrayDefaults(mergeRootWrites(answered), random);
      if (!form) continue;
      const wider = addUnrelatedData(form, random);
      const given = playForm(wider);
      comparePlays(
        comparison,
        wider,
        playForm(form),
        typeof given === 'string' ? given : omitUnrelated(given),
        true,
      );
    }
    // Taken out, so that the next part reports only its own.
    expect(comparison.different.splice(0)).toEqual([]);
  },
);

/** Counted by the tests above, so it holds only when all of them run. */
it('compares every form once and leaves out only what is listed', () => {
  const { failed, refused, distinct } = comparison;
  expect(judged).toEqual(names);
  expect(failed).toEqual(ENDLESS);
  expect(refused).toEqual(REFUSED);
  expect(distinct.size).toBe(3057);
});
