import { expect, it } from 'vitest';

import { readOpeningAnswers } from '@/schema-form/core/engine/__tests__/fixtures/modelAnswers';

import { rebuildAnswerForm } from './fixtures/rebuildAnswerForm';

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
  expect(different).toEqual({});
  expect(compared).toEqual({ forms: 4027, inputs: 16_656 });
});
