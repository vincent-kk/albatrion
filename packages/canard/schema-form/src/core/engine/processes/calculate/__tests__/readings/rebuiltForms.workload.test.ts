import { expect, it } from 'vitest';

import { readOpeningAnswers } from '@/schema-form/core/engine/__tests__/fixtures/modelAnswers';

import { rebuildAnswerForm } from './fixtures/rebuildAnswerForm';

const spellPlaces = (input: number, places: readonly string[]): string[] =>
  places.map(
    (place) =>
      'input ' + input + ' ' + place.replace(' ', ' settled again of '),
  );
/** The places a stale condition of a field leaves wrong: its decision, the liveness and the facts it remembers. */
const listDecision = (input: number, field: string): string[] =>
  spellPlaces(input, ['solved ' + field, 'live ' + field, 'key ' + field]);
/** The same for a fragment of a row, which selects the declaration of `v` and hides nothing by itself. */
const listRowDecision = (input: number, row: string): string[] =>
  spellPlaces(input, ['solved ' + row, 'solved ' + row + '/v', 'key ' + row]);

/**
 * Forms that hold a decision made before what it reads was a field, with every place that differs. A form that is not
 * named for its defect of KNOWN-DEFECTS.md (step 03) names it in a comment.
 */
const KNOWN: Record<string, readonly string[]> = {
  'condition-reads-place-hidden-by-its-fragment': listDecision(0, '/q'),
  'condition-reads-below-a-number-of-a-fragment': listDecision(0, '/q'),
  'rules-read-below-a-number-or-object-that-holds-a-list': [
    ...listDecision(0, '/q'),
    ...listDecision(1, '/q'),
  ],
  'row-condition-reads-a-key-beside-another-row-type': listDecision(
    1,
    '/d/0/f',
  ),
  'row-under-a-conflict-shows-again': listRowDecision(0, '/s/0'),
  // The cause of `row-under-a-conflict-shows-again`.
  'conflicts 194': [0, 1].flatMap((input) => listRowDecision(input, '/s/1')),
  // The cause of `condition-reads-place-hidden-by-its-fragment`.
  'arrivals 108': listDecision(0, '/q'),
  // The cause of `rules-read-below-a-number-or-object-that-holds-a-list`.
  'listArrivals 181': [0, 1, 2].flatMap((input) => listDecision(input, '/r')),
};

/** Keep the input, the member and the address of a difference; ids and values follow from them. */
const readPlace = (difference: string): string =>
  difference.split(': held ')[0]!.replace(/ \(\d+\)$/, '');

it('holds after every input what it derives again from its values', () => {
  const compared = { forms: 0, inputs: 0 };
  const different: Record<string, readonly string[]> = {};
  for (const answer of readOpeningAnswers()) {
    const { refusal, inputs, differences } = rebuildAnswerForm(answer);
    if (refusal) continue;
    compared.forms++;
    compared.inputs += inputs;
    if (differences.length)
      different[answer.name] = [...new Set(differences.map(readPlace))];
  }
  expect(different).toEqual(KNOWN);
  expect(compared).toEqual({ forms: 3628, inputs: 14_789 });
});
