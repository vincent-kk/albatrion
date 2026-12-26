import { beforeAll, expect, it } from 'vitest';

import { createRandom } from '@/schema-form/core/engine/__tests__/fixtures/createRandom';
import {
  type ModelAnswer,
  readOpeningAnswers,
} from '@/schema-form/core/engine/__tests__/fixtures/modelAnswers';

import { pickStops } from './fixtures/pickStops';
import { recordInputs } from './fixtures/recordInputs';
import { CLOSE, countCalculationCalls } from './fixtures/stopInputs';
import { stopRecordedInputs } from './fixtures/stopRecordedInputs';

/** Tell a form written for one rule from a random one, which its seed names. */
const isNamed = ({ name }: ModelAnswer): boolean =>
  !/^(\w+ )?\d+$/.test(String(name));

/**
 * Stop the inputs of every form the engine serves.
 * @param answers - The forms.
 * @param listStops - Chooses the calls to stop an input at.
 * @returns How many forms and inputs were stopped, how many stops were chosen and made, how many of these at the entry
 *   that closes the operation, and the first difference of each form that has any.
 */
function stopForms(
  answers: readonly ModelAnswer[],
  listStops: Parameters<typeof stopRecordedInputs>[1],
) {
  const found = { forms: 0, inputs: 0, chosen: 0, stops: 0, closing: 0 };
  const different: string[] = [];
  for (const answer of answers) {
    const recorded = recordInputs(answer);
    if (typeof recorded === 'string') continue;
    const { stops, differences } = stopRecordedInputs(recorded, (calls) => {
      const chosen = listStops(calls);
      found.chosen += chosen.length;
      return chosen;
    });
    found.forms++;
    found.inputs += recorded.inputs.length;
    found.stops += stops.length;
    found.closing += stops.filter((name) => name === CLOSE).length;
    if (differences.length) different.push(answer.name + ' ' + differences[0]);
  }
  return { ...found, different };
}

beforeAll(countCalculationCalls, 60_000);

it('leaves nothing in a form written for one rule, at whatever call an input stops', () => {
  const { different, forms, inputs, chosen, stops, closing } = stopForms(
    readOpeningAnswers().filter(isNamed),
    (calls) => [...calls.keys()],
  );
  expect(different).toEqual([]);
  expect(stops).toBe(chosen);
  expect({ forms, inputs, closing }).toEqual({
    forms: 105,
    inputs: 301,
    closing: 301,
  });
});

/** A sample: a defect that shows at a few calls can be missed here; the named forms are stopped at every call. */
it('leaves nothing in a random form, at a drawn call of two drawn functions of each input', () => {
  const random = createRandom(1);
  const { different, forms, inputs, chosen, stops } = stopForms(
    readOpeningAnswers().filter((answer) => !isNamed(answer)),
    (calls) => pickStops(calls, random, 2),
  );
  expect(different).toEqual([]);
  expect(stops).toBe(chosen);
  expect({ forms, inputs, stops }).toEqual({
    forms: 3521,
    inputs: 14_477,
    stops: 2 * 14_477,
  });
});
