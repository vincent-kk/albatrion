import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

import { createRandom } from '@/schema-form/core/engine/__tests__/fixtures/createRandom';
import { divideForms } from '@/schema-form/core/engine/__tests__/fixtures/divideForms';
import {
  type ModelAnswer,
  readModelAnswers,
  readOpeningAnswers,
} from '@/schema-form/core/engine/__tests__/fixtures/modelAnswers';

import { REPORT, listReportingCalls } from './fixtures/listReportingCalls';
import { pickStops } from './fixtures/pickStops';
import { recordInputs } from './fixtures/recordInputs';
import { CLOSE, countCalculationCalls } from './fixtures/stopInputs';
import { stopRecordedInputs } from './fixtures/stopRecordedInputs';

/** The answered forms at the edges of the rules. Only these have inputs that do not settle. */
const BOUNDARY = resolve(
  __dirname,
  '../../../../../../../../../../tools/model-scenes/boundary-answers.jsonl',
);

/** How many forms a part has whose inputs are stopped at every call, or run up to a limit: far fewer than others take. */
const NAMED_PART = 15;
const ENDLESS_PART = 20;

/** Tell a form written for one rule from a random one, which its seed names. */
const isNamed = ({ name }: ModelAnswer): boolean =>
  !/^(\w+ )?\d+$/.test(String(name));

/**
 * Stop the inputs of every form the engine serves.
 * @param answers - The forms.
 * @param listStops - Chooses the calls to stop an input at.
 * @returns How many forms and inputs were stopped and how many of these exceed a limit, how many stops were chosen and
 *   made, how many of these at the entry that closes the operation and at the one that reports a limit, and the first
 *   difference of each form that has any.
 */
function stopForms(
  answers: Iterable<ModelAnswer>,
  listStops: Parameters<typeof stopRecordedInputs>[1],
) {
  const found = {
    forms: 0,
    inputs: 0,
    endless: 0,
    chosen: 0,
    stops: 0,
    closing: 0,
    reporting: 0,
  };
  const different: string[] = [];
  for (const answer of answers) {
    const recorded = recordInputs(answer);
    if (typeof recorded === 'string') continue;
    const { stops, differences } = stopRecordedInputs(recorded, (calls, index) => {
      const chosen = listStops(calls, index);
      found.chosen += chosen.length;
      return chosen;
    });
    found.forms++;
    found.inputs += recorded.inputs.length;
    found.endless += answer.discarded?.length ?? 0;
    found.stops += stops.length;
    found.closing += stops.filter((name) => name === CLOSE).length;
    found.reporting += stops.filter((name) => name === REPORT).length;
    if (differences.length) different.push(answer.name + ' ' + differences[0]);
  }
  return { ...found, different };
}

beforeAll(countCalculationCalls, 60_000);

describe('a form written for one rule', () => {
  const { parts, names, judged } = divideForms(
    readOpeningAnswers().filter(isNamed),
    NAMED_PART,
  );
  const total = { forms: 0, inputs: 0, closing: 0 };

  it.each(parts)(
    'holds nothing of an input that stops, at whatever call, from %s on',
    (_first, part) => {
      const { different, forms, inputs, chosen, stops, closing } = stopForms(
        part,
        (calls) => [...calls.keys()],
      );
      total.forms += forms;
      total.inputs += inputs;
      total.closing += closing;
      expect(different).toEqual([]);
      expect(stops).toBe(chosen);
      expect(closing).toBe(inputs);
    },
  );

  /** Counted by the tests above, so it holds only when all of them run. */
  it('is stopped once, whichever it is', () => {
    expect(judged).toEqual(names);
    expect(total).toEqual({ forms: 118, inputs: 338, closing: 338 });
  });
});

/** A sample: a defect that shows at a few calls can be missed here; the named forms are stopped at every call. */
describe('a random form', () => {
  const { parts, names, judged } = divideForms(
    readOpeningAnswers().filter((answer) => !isNamed(answer)),
  );
  const total = { forms: 0, inputs: 0, stops: 0 };
  /** One source for all parts: a part that runs without those before it draws other calls. */
  const random = createRandom(1);

  it.each(parts)(
    'holds nothing of an input that stops at a drawn call of two drawn functions, from %s on',
    (_first, part) => {
      const { different, forms, inputs, chosen, stops } = stopForms(
        part,
        (calls) => pickStops(calls, random, 2),
      );
      total.forms += forms;
      total.inputs += inputs;
      total.stops += stops;
      expect(different).toEqual([]);
      expect(stops).toBe(chosen);
    },
  );

  /** Counted by the tests above, so it holds only when all of them run. */
  it('is stopped once, whichever it is', () => {
    expect(judged).toEqual(names);
    expect(total).toEqual({
      forms: 5133,
      inputs: 21_747,
      stops: 2 * 21_747,
    });
  });
});

describe('a form whose input exceeds a limit', () => {
  const { parts, names, judged } = divideForms(
    readModelAnswers(BOUNDARY).filter(({ discarded }) => discarded),
    ENDLESS_PART,
  );
  const total = { forms: 0 };

  it.each(parts)(
    'holds nothing of an input that stops while it reports that, from %s on',
    (_first, part) => {
      const { different, forms, endless, chosen, stops, reporting } = stopForms(
        part,
        listReportingCalls,
      );
      total.forms += forms;
      expect(different).toEqual([]);
      expect(stops).toBe(chosen);
      expect(reporting).toBe(endless);
    },
  );

  /** Counted by the tests above, so it holds only when all of them run. */
  it('opens and is stopped once, whichever it is', () => {
    expect(judged).toEqual(names);
    expect(total).toEqual({ forms: names.length });
  });
});
