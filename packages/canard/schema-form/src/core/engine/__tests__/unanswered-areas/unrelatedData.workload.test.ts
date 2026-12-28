import { expect, it } from 'vitest';

import { divideForms } from '../fixtures/divideForms';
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

const { parts, names, judged } = divideForms(listObjectForms());
const comparison = createPlayComparison();

it.each(parts)(
  'shows the same with fields and data no expression reads, from %s on',
  (_first, part) => {
    for (const { form: answered, random } of part) {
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
    // Taken out, so that the next part reports only its own.
    expect(comparison.different.splice(0)).toEqual([]);
  },
);

/** Counted by the tests above, so it holds only when all of them run. */
it('compares every form once and leaves out only what is listed', () => {
  const { failed, refused, distinct } = comparison;
  expect(judged).toEqual(names);
  expect(failed).toEqual({});
  expect(refused).toEqual(REFUSED);
  expect(distinct.size).toBe(4333);
});
