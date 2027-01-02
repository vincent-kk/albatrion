import { beforeAll, describe, expect, it } from 'vitest';

import { createRandom } from '@/schema-form/core/engine/__tests__/fixtures/createRandom';
import { divideForms } from '@/schema-form/core/engine/__tests__/fixtures/divideForms';
import {
  type ModelAnswer,
  readModelAnswers,
} from '@/schema-form/core/engine/__tests__/fixtures/modelAnswers';

import { pickStops } from './fixtures/pickStops';
import { stopForms } from './fixtures/stopForms';
import { countCalculationCalls } from './fixtures/stopInputs';

/** How many forms a part has whose inputs are stopped at every call: far fewer than others take. */
const NAMED_PART = 15;

/** Tell a form written for one rule from a random one, which its seed names. */
const isNamed = ({ name }: ModelAnswer): boolean =>
  !/^(\w+ )?\d+$/.test(String(name));

beforeAll(countCalculationCalls, 60_000);

describe('a form written for one rule', () => {
  const { parts, names, judged } = divideForms(
    readModelAnswers().filter(isNamed),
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
    expect(total).toEqual({ forms: 119, inputs: 341, closing: 341 });
  });
});

/** A sample: a defect that shows at a few calls can be missed here; the named forms are stopped at every call. */
describe('a random form', () => {
  const { parts, names, judged } = divideForms(
    readModelAnswers().filter((answer) => !isNamed(answer)),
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
      forms: 5556,
      inputs: 24_112,
      stops: 2 * 24_112,
    });
  });
});
