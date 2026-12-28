import { beforeAll, describe, expect, it } from 'vitest';

import type { ModelAnswer } from '@/schema-form/core/engine/__tests__/fixtures/modelAnswers';

import type { OperationInput } from '../../../../../structures/contract/types/calculator';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import { operate } from '../operate';
import { compileForm, createEngineState } from './fixtures/createEngineState';
import { REPORT, listReportingCalls } from './fixtures/listReportingCalls';
import { recordInputs } from './fixtures/recordInputs';
import {
  CLOSE,
  countCalculationCalls,
  runCounted,
} from './fixtures/stopInputs';
import { stopRecordedInputs } from './fixtures/stopRecordedInputs';

const NUMBER = { type: 'number' };
type Form = Pick<
  ModelAnswer,
  'schema' | 'initial' | 'steps' | 'discarded' | 'inject'
>;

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
  'rows only a fragment declares': {
    schema: {
      type: 'object',
      properties: { on: NUMBER, rows: { type: 'array' } },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            rows: { items: { type: 'object', properties: { v: NUMBER } } },
          },
        },
      ],
    },
    initial: { on: 0, rows: [{ v: 1 }] },
    steps: [{ merge: { on: 1, rows: [{ v: 2 }] } }],
  },
  'a list that loses its value and keeps its rows for a step': {
    schema: {
      type: 'object',
      properties: {
        on: NUMBER,
        k: NUMBER,
        read: { ...NUMBER, controls: { derived: '/l/0/v' } },
      },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            l: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  v: NUMBER,
                  u: { ...NUMBER, controls: { derived: '/k + 1' } },
                },
                allOf: [
                  {
                    controls: { active: './v === undefined' },
                    properties: { w: NUMBER },
                  },
                ],
              },
            },
          },
        },
      ],
    },
    initial: { on: 0, k: 1, l: [{ v: 1 }, { v: 2 }] },
    steps: [{ set: ['on', 1] }, { merge: { l: [{ v: 3 }] } }],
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
  'a handler whose entries meet in fields, keys and rows': {
    schema: {
      type: 'object',
      properties: {
        go: NUMBER,
        o: { type: 'object', properties: { a: NUMBER } },
        rows: {
          type: 'array',
          items: { type: 'object', properties: { a: NUMBER } },
        },
      },
    },
    inject: {
      '#/properties/go': [
        {
          when: 1,
          write: {
            '/o': { give: { a: 2, t: { u: 1 } } },
            '/o/t/v': 3,
            '/rows': { give: [{ a: 4 }, { t: {} }] },
            '/rows/1/t/u': 5,
            '/rows/7/a': 6,
          },
        },
        { when: 2, write: { '/o/t': { clear: 1 }, '/rows/0/t/u': 7 } },
      ],
    },
    initial: { go: 0, o: { t: 8 }, rows: [{ a: 9 }] },
    steps: [{ set: ['go', 1] }, { set: ['go', 2] }],
  },
};

/** A field that hides itself as soon as `on` is 2, which never settles. */
const LOOP = {
  ...NUMBER,
  default: 1,
  controls: { active: '/on === 2 && ../loop === undefined' },
};
/** Forms whose first step exceeds a limit. */
const ENDLESS: Record<string, Form> = {
  'one field': {
    schema: { type: 'object', properties: { on: NUMBER, loop: LOOP } },
    initial: { on: 1 },
    steps: [{ set: ['on', 2] }, { set: ['on', 3] }],
    discarded: [1],
  },
  'rows, a formula and undeclared keys': {
    schema: {
      type: 'object',
      properties: {
        on: NUMBER,
        rack: {
          type: ['array', 'null'],
          items: {
            type: ['object', 'null'],
            properties: {
              tag: NUMBER,
              sum: { ...NUMBER, controls: { derived: '/on + 1' } },
            },
            allOf: [
              {
                controls: { active: './tag === 1' },
                properties: { mark: { ...NUMBER, default: 9 } },
              },
            ],
          },
        },
        loop: LOOP,
      },
    },
    initial: { on: 1, rack: [null] },
    steps: [
      { merge: { on: 2, rack: [{ tag: 1, mark: 2, spare: 3 }] } },
      { set: ['rack', [{ tag: 2, mark: 2, spare: 3 }]] },
      { set: ['on', 3] },
      { insert: ['rack', 0, { tag: 1, mark: 3, spare: 3 }] },
      { remove: ['rack', 0] },
    ],
    discarded: [1],
  },
};

/** Forms whose first input is a write, with the value it gives and what is loaded into the form that gave the write up. */
const WRITTEN: Record<
  string,
  Pick<Form, 'schema'> & { value: object; loaded: object }
> = {
  'a list whose rows a condition declares': {
    schema: {
      type: 'object',
      properties: { on: NUMBER, rows: { type: 'array' } },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            rows: { items: { type: 'object', properties: { v: NUMBER } } },
          },
        },
      ],
    },
    value: { on: 1, rows: [{ v: 1 }, null] },
    loaded: { on: 0, rows: [{ v: 2 }] },
  },
  'fields that show and hide while it settles': {
    schema: {
      type: 'object',
      properties: {
        on: NUMBER,
        late: { ...NUMBER, controls: { derived: '/on' } },
        o: {
          type: 'object',
          properties: { a: NUMBER, l: { type: 'array', items: NUMBER } },
          controls: { active: '/late !== 1' },
        },
        n: { ...NUMBER, default: 3, controls: { active: '/late === 1' } },
      },
    },
    value: { on: 1, late: 0, o: { a: 1, l: [1, 2] } },
    loaded: { on: 0, o: { a: 2, l: [3] } },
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

  it.each(Object.entries(WRITTEN))(
    'leaves nothing of a first write to %s, whether a load or the same write follows',
    (_, { schema, value, loaded }) => {
      const compiled = compileForm(schema as Parameters<typeof compileForm>[0]);
      const write: OperationInput = {
        kind: 'write',
        target: { segments: [] },
        value,
        mode: 'replace',
        origin: 'call',
      };
      const load: OperationInput = {
        kind: 'load',
        scope: 'mount',
        value: loaded,
      };
      const run = (form: EngineState, input: OperationInput) =>
        operate(form, { context: undefined, initialData: undefined }, input);
      // The compiled form keeps what its first use finds, which later ones do not look for again.
      run(createEngineState(compiled), write);
      const { stops, differences } = stopRecordedInputs(
        { compiled, context: undefined, inputs: [write, write] },
        (names) => [...names.keys()],
      );
      expect(differences).toEqual([]);
      expect(stops.length).toBeGreaterThan(100);
      const { calls } = runCounted(
        () => run(createEngineState(compiled), write),
        true,
      );
      const fresh = createEngineState(compiled);
      const outcome = run(fresh, load);
      for (const at of calls.keys()) {
        const form = createEngineState(compiled);
        expect(
          runCounted(() => run(form, write), true, at).stoppedAt,
        ).toBeDefined();
        expect(run(form, load)).toEqual(outcome);
        expect(form.readings).toEqual(fresh.readings);
      }
    },
  );

  it.each(Object.entries(ENDLESS))(
    'leaves nothing in a form with %s when it stops while it reports a limit',
    (name, form) => {
      const recorded = recordInputs({ name, reads: [], ...form });
      if (typeof recorded === 'string') throw new Error(recorded);
      const { stops, differences } = stopRecordedInputs(
        recorded,
        listReportingCalls,
      );
      expect(differences).toEqual([]);
      expect(stops.filter((stop) => stop === REPORT)).toHaveLength(1);
      expect(stops).toEqual(
        expect.arrayContaining(['readSegments', 'orderGateReports']),
      );
    },
  );
});
