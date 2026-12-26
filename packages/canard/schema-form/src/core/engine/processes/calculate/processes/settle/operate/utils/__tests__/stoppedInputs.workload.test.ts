import { beforeAll, expect, it } from 'vitest';

import { createRandom } from '@/schema-form/core/engine/__tests__/fixtures/createRandom';
import {
  type ModelAnswer,
  readModelAnswers,
} from '@/schema-form/core/engine/__tests__/fixtures/modelAnswers';

import { pickStops } from './fixtures/pickStops';
import { recordInputs } from './fixtures/recordInputs';
import { countCalculationCalls } from './fixtures/stopInputs';
import {
  type StoppedForm,
  stopRecordedInputs,
} from './fixtures/stopRecordedInputs';

/** Tell a form written for one rule from a random one, which its seed names. */
const isNamed = ({ name }: ModelAnswer): boolean =>
  !/^(\w+ )?\d+$/.test(String(name));

/**
 * Stop the inputs of every form the engine serves.
 * @param answers - The forms.
 * @param stop - Stops the inputs of one of them.
 * @returns How many forms were stopped, and the first difference of each form that has any.
 */
function stopForms(
  answers: readonly ModelAnswer[],
  stop: (recorded: Parameters<typeof stopRecordedInputs>[0]) => StoppedForm,
) {
  let forms = 0;
  const different: string[] = [];
  for (const answer of answers) {
    const recorded = recordInputs(answer);
    if (typeof recorded === 'string') continue;
    forms++;
    const [difference] = stop(recorded).differences;
    if (difference) different.push(answer.name + ' ' + difference);
  }
  return { forms, different };
}

beforeAll(countCalculationCalls, 60_000);

it('leaves nothing in a form written for one rule, at whatever call an input stops', () => {
  const { forms, different } = stopForms(
    readModelAnswers().filter(isNamed),
    (recorded) => stopRecordedInputs(recorded, (calls) => [...calls.keys()]),
  );
  expect(different).toEqual([]);
  expect(forms).toBeGreaterThan(80);
});

/**
 * A sample: an object whose keys were marked as listed before they were is found among the named forms only, because
 * that shows in 23 of the 3,393 served forms, and there at a few calls.
 */
it('leaves nothing in a random form, at a drawn call of two drawn functions of each input', () => {
  const random = createRandom(1);
  const { forms, different } = stopForms(
    readModelAnswers().filter((answer) => !isNamed(answer)),
    (recorded) =>
      stopRecordedInputs(recorded, (calls) => pickStops(calls, random, 2)),
  );
  expect(different).toEqual([]);
  expect(forms).toBeGreaterThan(3000);
});
