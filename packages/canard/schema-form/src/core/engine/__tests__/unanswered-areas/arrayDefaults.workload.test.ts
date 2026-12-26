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

it('gives arrays the same default rows with fields and data no expression reads', () => {
  const comparison = createPlayComparison();
  for (const [answered, random] of listObjectForms()) {
    const form = addArrayDefaults(mergeRootWrites(answered), random);
    if (!form) continue;
    const wider = addUnrelatedData(form, random);
    const [wanted, given] = [form, wider].map((each) => playForm(each));
    if (typeof wanted === 'string' || typeof given === 'string') continue;
    comparePlays(comparison, wider, wanted!, omitUnrelated(given!));
  }
  const { different, failed, distinct } = comparison;
  expect(different).toEqual([]);
  expect(failed).toEqual(ENDLESS);
  expect(distinct.size).toBeGreaterThan(1500);
});
