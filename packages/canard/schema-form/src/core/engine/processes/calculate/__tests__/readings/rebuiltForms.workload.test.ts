import { expect, it } from 'vitest';

import { readOpeningAnswers } from '@/schema-form/core/engine/__tests__/fixtures/modelAnswers';

import { rebuildAnswerForm } from './fixtures/rebuildAnswerForm';

/**
 * Forms that hold a decision made before what it reads was a field, by the row of KNOWN-DEFECTS.md (step 03) that
 * describes the defect.
 */
const KNOWN: Record<string, string> = {
  'condition-reads-place-hidden-by-its-fragment':
    'condition-reads-place-hidden-by-its-fragment',
  'condition-reads-below-a-number-of-a-fragment':
    'condition-reads-below-a-number-of-a-fragment',
  'rules-read-below-a-number-or-object-that-holds-a-list':
    'rules-read-below-a-number-or-object-that-holds-a-list',
  'row-condition-reads-a-key-beside-another-row-type':
    'row-condition-reads-a-key-beside-another-row-type',
  'row-under-a-conflict-shows-again': 'row-under-a-conflict-shows-again',
  'conflicts 194': 'row-under-a-conflict-shows-again',
  'arrivals 108': 'condition-reads-place-hidden-by-its-fragment',
  'listArrivals 181': 'rules-read-below-a-number-or-object-that-holds-a-list',
};

it('holds after every input what it derives again from its values', () => {
  const compared = { forms: 0, inputs: 0 };
  const different: Record<string, string> = {};
  for (const answer of readOpeningAnswers()) {
    const { refusal, inputs, differences } = rebuildAnswerForm(answer);
    if (refusal) continue;
    compared.forms++;
    compared.inputs += inputs;
    if (differences.length) different[answer.name] = differences[0]!;
  }
  const unknown = Object.entries(different).filter(([name]) => !KNOWN[name]);
  expect(unknown).toEqual([]);
  expect(Object.keys(different).sort()).toEqual(Object.keys(KNOWN).sort());
  expect(compared).toEqual({ forms: 3610, inputs: 14_734 });
});
