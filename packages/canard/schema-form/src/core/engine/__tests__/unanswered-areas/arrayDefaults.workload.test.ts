import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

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

it('gives arrays the same default rows with fields and data no expression reads', () => {
  const comparison = createPlayComparison();
  for (const [answered, random] of listObjectForms()) {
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
  const { different, failed, refused, distinct } = comparison;
  expect(different).toEqual([]);
  expect(failed).toEqual(ENDLESS);
  expect(refused).toEqual(REFUSED);
  expect(distinct.size).toBe(3057);
});
