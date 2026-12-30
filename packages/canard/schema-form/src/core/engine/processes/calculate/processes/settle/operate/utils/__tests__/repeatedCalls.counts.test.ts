import { beforeAll, expect, it } from 'vitest';

import type { ModelAnswer } from '@/schema-form/core/engine/__tests__/fixtures/modelAnswers';

import { operate } from '../operate';
import { createEngineState } from './fixtures/createEngineState';
import { recordInputs } from './fixtures/recordInputs';
import { countCalculationCalls, runCounted } from './fixtures/stopInputs';

const D = { $ref: '#/$defs/D' };

/** A list whose rows two pieces declare, one of them by a reference to the other, so its rows ask where the declarations stand. */
const FORM = {
  name: 'rows by two ways',
  schema: {
    type: 'object',
    allOf: [
      { properties: { rows: { items: D } } },
      { controls: { active: '/k !== 1' }, properties: { rows: { items: { $ref: '#/$defs/E' } } } },
    ],
    $defs: {
      D: { properties: { a: { type: 'number' } }, allOf: [{ controls: { active: "./t === 'a'" } }] },
      E: { ...D, properties: { a: {} } },
    },
  },
  initial: {},
  steps: [{ merge: { rows: [{ t: 'a' }] } }],
  reads: [],
} as unknown as ModelAnswer;

beforeAll(countCalculationCalls, 60_000);

// The forms of one graph share the answers it keeps. Which form asked last must not decide what the next one calls.
it('makes the same calls for an input that another form of the graph has just had', () => {
  const recorded = recordInputs(FORM);
  if (typeof recorded === 'string') throw new Error(recorded);
  const { compiled, context, inputs } = recorded;
  const forms = [createEngineState(compiled), createEngineState(compiled)];
  expect(inputs).toHaveLength(2);
  inputs.forEach((input, index) => {
    const [first, second] = forms.map(
      (form) =>
        runCounted(() => operate(form, { context, initialData: undefined }, input), index === 0).calls,
    );
    expect(first.length).toBeGreaterThan(100);
    expect(second).toEqual(first);
  });
});
