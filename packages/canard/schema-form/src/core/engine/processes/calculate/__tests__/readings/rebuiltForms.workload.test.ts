import { resolve } from 'node:path';
import { expect, it } from 'vitest';

import { divideForms } from '@/schema-form/core/engine/__tests__/fixtures/divideForms';
import {
  readModelAnswers,
  readOpeningAnswers,
} from '@/schema-form/core/engine/__tests__/fixtures/modelAnswers';

import { rebuildAnswerForm } from './fixtures/rebuildAnswerForm';

/** Keep the input, the member and the address of a difference; ids and values follow from them. */
const readPlace = (difference: string): string =>
  difference.split(': held ')[0]!.replace(/ \(\d+\)$/, '');

const { parts, names, judged } = divideForms(readOpeningAnswers());
const compared = { forms: 0, inputs: 0 };

it.each(parts)(
  'holds after every input what it derives again from its values, from %s on',
  (_first, part) => {
    const different: Record<string, readonly string[]> = {};
    for (const answer of part) {
      const { refusal, inputs, differences } = rebuildAnswerForm(answer);
      if (refusal) continue;
      compared.forms++;
      compared.inputs += inputs;
      if (differences.length)
        different[answer.name] = [...new Set(differences.map(readPlace))];
    }
    expect(different).toEqual({});
  },
);

/** Counted by the tests above, so it holds only when all of them run. */
it('compares every form that opens once', () => {
  expect(judged).toEqual(names);
  expect(compared).toEqual({ forms: 5451, inputs: 23_276 });
});

/**
 * The forms of the boundary table whose object holds the value at the name of a hidden field itself. An output of which only
 * the places that changed are made again has to keep that value.
 */
const OWN_NAMES = readModelAnswers(
  resolve(
    __dirname,
    '../../../../../../../tools/model-scenes/boundary-answers.jsonl',
  ),
).filter(({ name }) => String(name).startsWith('own-name/'));

it('holds what it derives again where an object holds the name of a hidden field itself', () => {
  const different: Record<string, readonly string[]> = {};
  for (const answer of OWN_NAMES) {
    const { refusal, differences } = rebuildAnswerForm(answer);
    if (refusal || differences.length)
      different[answer.name] = refusal ? [refusal] : differences;
  }
  expect(different).toEqual({});
  expect(OWN_NAMES.length).toBe(720);
});
