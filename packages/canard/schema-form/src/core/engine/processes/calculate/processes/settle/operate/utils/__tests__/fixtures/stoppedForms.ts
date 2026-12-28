import type { ModelAnswer } from '@/schema-form/core/engine/__tests__/fixtures/modelAnswers';

import type { OperationInput } from '../../../../../../structures/contract/types/calculator';

const NUMBER = { type: 'number' };
/** A list whose output ends before its empty rows. */
const TRIMMED = {
  type: 'array',
  items: { type: 'string' },
  options: { omitTrailingEmpty: true },
};
/** A form with its first load and the inputs after it. */
export type Form = Pick<
  ModelAnswer,
  'schema' | 'initial' | 'steps' | 'discarded' | 'inject'
>;

/** Small forms that keep something between inputs which a stopped input can leave wrong. */
export const FORMS: Record<string, Form> = {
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
  'a row that comes back to the place that declares its object': {
    schema: {
      type: 'object',
      properties: {
        l: {
          type: 'array',
          prefixItems: [
            {
              type: 'object',
              properties: { o: { type: 'object', properties: { p: NUMBER } } },
            },
          ],
          items: { type: 'object', properties: { k: NUMBER } },
        },
      },
    },
    initial: { l: [{ o: { p: 1, z: 2 } }] },
    steps: [{ insert: ['l', 0, {}] }, { remove: ['l', 0] }],
  },
  'a list that leaves its empty end out': {
    schema: { type: 'object', properties: { rows: TRIMMED } },
    initial: { rows: ['x', '', 'y'] },
    steps: [
      { merge: { rows: ['x', '', ''] } },
      { merge: { rows: ['x', '', 'z'] } },
    ],
  },
  'a formula whose zero changes its sign': {
    schema: {
      type: 'object',
      properties: {
        on: NUMBER,
        zero: { ...NUMBER, controls: { derived: '../on * 0' } },
      },
    },
    initial: { on: 1, zero: 0 },
    steps: [{ set: ['on', -1] }, { set: ['on', 1] }],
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

/** A field that hides itself as soon as `on` is 2, which never settles. */
const LOOP = {
  ...NUMBER,
  default: 1,
  controls: { active: '/on === 2 && ../loop === undefined' },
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
/** Forms whose first step exceeds a limit. */
export const ENDLESS: Record<string, Form> = {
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

/** Replace the whole value of a form. */
const write = (value: object): OperationInput => ({
  kind: 'write',
  target: { segments: [] },
  value,
  mode: 'replace',
  origin: 'call',
});
/** A form with a list whose rows show another field while the first one is 1. */
const LISTED: Form['schema'] = {
  type: 'object',
  properties: {
    rows: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          v: NUMBER,
          w: { ...NUMBER, default: 2, controls: { active: '../v === 1' } },
        },
      },
    },
  },
};

/** Forms whose first input is no load, with that input and what is loaded into the form that gave it up. */
export const WRITTEN: Record<
  string,
  Pick<Form, 'schema'> & { input: OperationInput; loaded: object }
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
    input: write({ on: 1, rows: [{ v: 1 }, null] }),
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
    input: write({ on: 1, late: 0, o: { a: 1, l: [1, 2] } }),
    loaded: { on: 0, o: { a: 2, l: [3] } },
  },
  'a list that a function updates': {
    schema: LISTED,
    input: {
      kind: 'update',
      target: { segments: ['rows'] },
      mode: 'replace',
      origin: 'input',
      update: (rows) => [...((rows as undefined | object[]) ?? []), { v: 1 }],
    },
    loaded: { rows: [{ v: 0 }, { v: 1 }] },
  },
  'a list that gets a row': {
    schema: LISTED,
    input: {
      kind: 'array',
      target: { segments: ['rows'] },
      verb: { kind: 'push', value: { v: 1, z: 3 } },
    },
    loaded: { rows: [{ v: 1 }] },
  },
  'a list without the row that is updated': {
    schema: LISTED,
    input: {
      kind: 'array',
      target: { segments: ['rows'] },
      verb: { kind: 'update', index: 0, value: { v: 1 } },
    },
    loaded: { rows: [{ v: 1 }] },
  },
};

/** Each form of `FORMS` with the number of each of its inputs, the load first: a test for one input stays short. */
export const FORM_INPUTS: readonly (readonly [
  name: string,
  index: number,
  form: Form,
])[] = Object.entries(FORMS).flatMap(([name, form]) =>
  [undefined, ...form.steps].map((_, index) => [name, index, form] as const),
);
