import { expect, it } from 'vitest';

import { addUnrelatedData, mergeRootWrites } from './fixtures/addUnrelatedData';
import { comparePlays, createPlayComparison } from './fixtures/comparePlays';
import { listObjectForms } from './fixtures/listObjectForms';
import { playForm } from './fixtures/playForm';
import { omitUnrelated } from './fixtures/unrelatedData';

it('shows the same with fields and data no expression reads', () => {
  const comparison = createPlayComparison();
  for (const [answered, random] of listObjectForms()) {
    const form = mergeRootWrites(answered);
    const wider = addUnrelatedData(form, random);
    const [wanted, given] = [form, wider].map((each) => playForm(each));
    if (typeof wanted === 'string' || typeof given === 'string') continue;
    comparePlays(comparison, wider, wanted!, omitUnrelated(given!));
  }
  const { different, failed, distinct } = comparison;
  expect(different).toEqual([]);
  expect(failed).toEqual({});
  expect(distinct.size).toBeGreaterThan(3000);
});
