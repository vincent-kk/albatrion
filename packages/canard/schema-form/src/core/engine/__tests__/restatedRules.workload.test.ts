import { expect, it } from 'vitest';

import { divideForms } from './fixtures/divideForms';
import { judgeModelAnswer } from './fixtures/judgeModelAnswer';
import { type ModelAnswer, readBoundaryAnswers } from './fixtures/modelAnswers';
import { RESTATEMENTS } from './fixtures/restateAnswer';

/**
 * The model does not read a rule with two reads, a `watch` or a rule that takes a part of an object, so no table asks them. A form whose
 * rules are said otherwise must still give what the model answered for it. This many forms of each way are judged.
 */
const FORMS = 2500;

/** Take forms from the whole table in even steps. */
const restateForms = (way: string): { name: string; original: ModelAnswer; restated: ModelAnswer }[] => {
  const forms = readBoundaryAnswers().flatMap((original) => {
    const restated = RESTATEMENTS[way]!(original);
    return restated ? [{ name: way + ': ' + original.name, original, restated }] : [];
  });
  const step = Math.max(1, Math.floor(forms.length / FORMS));
  return forms.filter((_, index) => index % step === 0);
};

const { parts, names, judged } = divideForms(Object.keys(RESTATEMENTS).flatMap(restateForms), 500);

it.each(parts)('gives the answer of the model when %s, and in the forms after it', (_first, part) => {
  const different: unknown[] = [];
  for (const { name, original, restated } of part) {
    const verdict = judgeModelAnswer(restated);
    // Whether the form itself is refused or differs is judged in `boundaryAnswers.workload.test.ts`.
    if (verdict.kind !== 'same' && judgeModelAnswer(original).kind !== verdict.kind) different.push([name, verdict]);
  }
  expect(different).toEqual([]);
});

/** Collected by the tests above, so it holds only when all of them run. */
it('judges forms of every way', () => {
  expect(judged).toEqual(names);
  for (const way of Object.keys(RESTATEMENTS))
    expect(names.filter((name) => name.startsWith(way)).length).toBeGreaterThanOrEqual(FORMS);
});
