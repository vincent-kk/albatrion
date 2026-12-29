import { expect, it } from 'vitest';

import { divideForms } from '../fixtures/divideForms';
import { comparePlays, createPlayComparison } from './fixtures/comparePlays';
import { listFormFamilies } from './fixtures/listFormFamilies';
import { playInDetail } from './fixtures/playInDetail';
import { omitUnrelated } from './fixtures/unrelatedData';
import {
  UNRELATED_DECLARATIONS,
  type UnrelatedName,
  addUnrelatedDeclaration,
} from './fixtures/unrelatedDeclarations';

/**
 * Pairs of which one side does not open, or that are refused by two names: `<the form alone> | <with the declaration>`.
 * All come from the one question about the whole form (`Admission.opensSourceRoutes`), which step 03 removes: a condition
 * closes an object-or-list field and a group, and a handler or a reference opens them where no condition stands. The list
 * says which pairs there are and not how many, so that a form added to the tables changes nothing here.
 */
const CLOSED = ['opens | array', 'opens | virtualGroup'];
const OPENED = ['array | opens'];
const REFUSED: Record<UnrelatedName, readonly string[]> = {
  'a condition that holds': CLOSED,
  'a condition that does not hold': CLOSED,
  'a condition that reads nothing': CLOSED,
  'an idle handler': OPENED,
  'an idle handler of an object': OPENED,
  'a reference': OPENED,
  'rows that recur': OPENED,
  'a property that recurs': OPENED,
  // It is refused before a feature the compiler reads after it.
  'a group': [
    ...OPENED,
    'derivedContainer | virtualGroup',
    'opens | virtualGroup',
    'union | virtualGroup',
  ],
  'alternatives nothing chooses': [],
  'a list': [],
  'a list that leaves its empty end out': [],
  'a formula': [],
  'a default of an object': [],
};

const DECLARATIONS = Object.keys(UNRELATED_DECLARATIONS) as UnrelatedName[];
const { parts, names, judged } = divideForms(listFormFamilies(), 100);
const comparisons = new Map(
  DECLARATIONS.map((name) => [name, createPlayComparison()]),
);

it.each(parts)(
  'shows and tells the same beside a declaration that has nothing to do with it, from %s on',
  (_first, part) => {
    for (const form of part) {
      const alone = playInDetail(form);
      for (const [name, comparison] of comparisons) {
        const wider = addUnrelatedDeclaration(form, name);
        const given = playInDetail(wider);
        comparePlays(
          comparison,
          { ...wider, name: form.name + ' beside ' + name },
          alone,
          typeof given === 'string' ? given : omitUnrelated(given),
        );
      }
    }
    // Taken out, so that the next part reports only its own.
    const different = [...comparisons.values()].flatMap((comparison) =>
      comparison.different.splice(0),
    );
    expect(different).toEqual([]);
  },
);

/** Collected by the tests above, so it holds only when all of them run. */
it('compares every form once and leaves out only what is listed', () => {
  expect(judged).toEqual(names);
  for (const [name, { refused }] of comparisons)
    expect({ [name]: Object.keys(refused).sort() }).toEqual({
      [name]: [...REFUSED[name]].sort(),
    });
  // A comparison that no pair reached would hold as well.
  for (const { distinct } of comparisons.values())
    expect(distinct.size).toBeGreaterThan(100);
});
