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

/** What a form without a neighbour can be refused as, or not, when the compiler never comes to read it. */
const UNREAD = [
  'addressedControl',
  'array',
  'derivedContainer',
  'opens',
  'options.terminal',
  'union',
];
/** A condition closes an object-or-list field and a group, which step 03 opens in every form. */
const BESIDE_A_CONDITION = [
  'opens | array',
  'opens | controls.inject',
  'opens | ref',
  'opens | virtualGroup',
];
/** A recursion also makes the read of a key no field declares a refusal. */
const BESIDE_A_RECURSION = [
  ...UNREAD.map((name) => name + ' | ref'),
  'array | opens',
  'opens | dependency',
];
/**
 * Pairs of which one side does not open, or that are refused by two names: `<the form alone> | <with the declaration>`.
 * The compiler still asks what else a form declares. A condition with a handler (`controls.inject`) or with a recursion
 * (`ref`) is refused before the form is read, and a handler or a reference opens an object-or-list field; step 02 ends
 * the first two and `dependency`, step 03 the rest. The list says which pairs there are and not how many, so that a
 * form added to the tables changes nothing here.
 */
const REFUSED: Record<UnrelatedName, readonly string[]> = {
  'a condition that holds': BESIDE_A_CONDITION,
  'a condition that does not hold': BESIDE_A_CONDITION,
  'a condition that reads nothing': BESIDE_A_CONDITION,
  'an idle handler': [
    ...[...UNREAD, 'ref'].map((name) => name + ' | controls.inject'),
    'array | opens',
  ],
  'a reference': ['array | opens'],
  'rows that recur': BESIDE_A_RECURSION,
  'a property that recurs': BESIDE_A_RECURSION,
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
