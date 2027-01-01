import { expect, it } from 'vitest';

import { FormWarningCode } from '@/schema-form/errors';

import { divideForms } from '../fixtures/divideForms';
import { comparePlays, createPlayComparison } from './fixtures/comparePlays';
import { drawPlainReferences } from './fixtures/drawPlainReferences';
import { listOrderedPieces } from './fixtures/listOrderedPieces';
import { listRepeatedDefinitions } from './fixtures/listRepeatedDefinitions';
import type { Form } from './fixtures/playForm';
import { playInDetail } from './fixtures/playInDetail';
import { SPELLINGS, spellForm } from './fixtures/referenceSpellings';

/**
 * A reference stands for its definition, so a schema shows and tells the same however it is written. A template shares what
 * several references bring, and what it merged too much would show here: the settings of alternatives, the order of the
 * keys and of the settings, flags and required marks.
 */
const { parts, names, judged } = divideForms(
  [
    ...listRepeatedDefinitions(),
    ...listOrderedPieces(),
    ...drawPlainReferences(600),
  ],
  100,
);
const comparison = createPlayComparison();

/**
 * Play a form in every channel but three that depend on the spelling: a schema holds the reference, a declaration that goes
 * on by another way has not changed (`readingChanges`) while a copy of it is another one, and the warning about several
 * active branches of an `oneOf` goes by where a condition is written, which in a definition is outside of the branch.
 */
const readPlay = (form: Form) => {
  const play = playInDetail(form);
  if (typeof play === 'string') return play;
  return play.map(({ reports, details, ...reading }) => ({
    ...reading,
    reports: reports.filter(
      ({ code }) => code !== FormWarningCode.MultipleGatedBranchesActive,
    ),
    details: details.filter((line) => !/^(\["told"|readingChanges)/.test(line)),
  }));
};

it.each(parts)(
  'shows the same however a definition is brought, from %s on',
  (_first, part) => {
    for (const form of part) {
      const wanted = readPlay(form);
      for (const spelling of Object.keys(SPELLINGS)) {
        const spelled = spellForm(form, spelling);
        comparePlays(comparison, spelled, wanted, readPlay(spelled));
      }
    }
    expect(comparison.different.splice(0)).toEqual([]);
  },
);

/** Counted by the tests above, so it holds only when all of them run. */
it('opens every form in every spelling', () => {
  expect(judged).toEqual(names);
  expect(comparison.refused).toEqual({});
});
