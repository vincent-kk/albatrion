import { beforeAll, describe, expect, it } from 'vitest';

import type { ModelAnswer } from '@/schema-form/core/engine/__tests__/fixtures/modelAnswers';

import { recordInputs } from './fixtures/recordInputs';
import { CLOSE, countCalculationCalls } from './fixtures/stopInputs';
import { stopRecordedInputs } from './fixtures/stopRecordedInputs';

const NUMBER = { type: 'number' };
type Form = Pick<ModelAnswer, 'schema' | 'initial' | 'steps'>;

/** Small forms that keep something between inputs which a stopped input can leave wrong. */
const FORMS: Record<string, Form> = {
  'an object with an undeclared key that appears': {
    schema: {
      type: 'object',
      properties: {
        on: NUMBER,
        o: { type: 'object', properties: { a: NUMBER } },
      },
      allOf: [
        {
          controls: { active: '/on === 2' },
          properties: { o: { type: 'string' } },
        },
      ],
    },
    initial: { on: 2, o: { a: 1, z: 2 } },
    steps: [{ set: ['on', 1] }, { set: ['on', 2] }],
  },
  'a row with a hidden value': {
    schema: {
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              on: NUMBER,
              v: { ...NUMBER, controls: { active: '../on === 1' } },
            },
          },
        },
      },
    },
    initial: { rows: [{ on: 0, v: 3 }] },
    steps: [{ push: ['rows', { on: 1, v: 4 }] }, { remove: ['rows', 0] }],
  },
  'a formula that reads a place of an array': {
    schema: {
      type: 'object',
      properties: {
        first: { ...NUMBER, controls: { derived: '../rows/0/a' } },
        rows: {
          type: 'array',
          items: { type: 'object', properties: { a: NUMBER } },
        },
      },
    },
    initial: { rows: [{ a: 1 }] },
    steps: [{ insert: ['rows', 0, { a: 2 }] }, { remove: ['rows', 0] }],
  },
};

describe('an input stopped at the entry of any function', () => {
  beforeAll(countCalculationCalls, 60_000);

  it.each(Object.entries(FORMS))(
    'leaves nothing in a form with %s and gives the same again',
    (name, form) => {
      const recorded = recordInputs({ name, reads: [], ...form });
      if (typeof recorded === 'string') throw new Error(recorded);
      expect(recorded.inputs).toHaveLength(1 + form.steps.length);
      let calls = 0;
      const { stops, differences } = stopRecordedInputs(recorded, (names) => {
        calls += names.length;
        return [...names.keys()];
      });
      expect(differences).toEqual([]);
      expect(stops).toHaveLength(calls);
      expect(stops.filter((name) => name === CLOSE)).toHaveLength(
        recorded.inputs.length,
      );
    },
  );
});
