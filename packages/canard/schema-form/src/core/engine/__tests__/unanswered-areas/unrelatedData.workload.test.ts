import { expect, it } from 'vitest';

import { divideForms } from '../fixtures/divideForms';
import { addUnrelatedData, mergeRootWrites } from './fixtures/addUnrelatedData';
import { comparePlays, createPlayComparison } from './fixtures/comparePlays';
import { listObjectForms } from './fixtures/listObjectForms';
import { playForm } from './fixtures/playForm';
import { omitUnrelated } from './fixtures/unrelatedData';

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
  // The added fields have conditions, and beside one no field can be an object or a list by its value (`Admission.isUnconditional`).
  expect(refused).toEqual({ 'opens | array': 1 });
  expect(distinct.size).toBe(5674);
});
