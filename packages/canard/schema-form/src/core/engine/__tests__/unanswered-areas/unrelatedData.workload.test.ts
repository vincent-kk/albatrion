import { expect, it } from 'vitest';

import { addUnrelatedData, mergeRootWrites } from './fixtures/addUnrelatedData';
import { comparePlays, createPlayComparison } from './fixtures/comparePlays';
import { listObjectForms } from './fixtures/listObjectForms';
import { playForm } from './fixtures/playForm';
import { omitUnrelated } from './fixtures/unrelatedData';

/**
 * Pairs that open on one side only, or are refused by another name: `<without the fields> | <with them>`. The engine picks
 * how to compile from whether any field of the form has a condition, and the added fields have some. Step 02 ends that.
 */
const REFUSED = {
  'opens | ref': 208,
  'opens | controls.inject': 28,
  'overlay | opens': 7,
  'overlay | controls.inject': 2,
  'overlay | ref': 1,
};

it('shows the same with fields and data no expression reads', () => {
  const comparison = createPlayComparison();
  for (const [answered, random] of listObjectForms()) {
    const form = mergeRootWrites(answered);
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
  expect(failed).toEqual({});
  expect(refused).toEqual(REFUSED);
  expect(distinct.size).toBe(3991);
});
