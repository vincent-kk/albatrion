import { expect, it, vi } from 'vitest';

import { judgeModelAnswer } from '@/schema-form/core/engine/__tests__/fixtures/judgeModelAnswer';
import type { ModelAnswer } from '@/schema-form/core/engine/__tests__/fixtures/modelAnswers';
import { buildFieldNodeTree, mountFieldNode } from '@/schema-form/core/surface';

import { rebuildAnswerForm } from '../../../../__tests__/readings/fixtures/rebuildAnswerForm';

/** A declaration a handler is put into is a copy, since a shared one would give the handler to every field. */
const NUMBER = { type: 'number' } as const;

/**
 * Forms whose list has rows for one step more than its value, or whose rule writes past the end of a list, with the
 * answers of the Lean model.
 */
const FORMS: Record<string, Omit<ModelAnswer, 'name'>> = {
  'a formula that asks for a value': {
    schema: {
      type: 'object',
      properties: { on: NUMBER, k: NUMBER },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            l: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  u: { ...NUMBER, controls: { derived: '/k + 1' } },
                },
              },
            },
          },
        },
      ],
    },
    initial: { l: [{}], k: 1 },
    steps: [{ set: [['on'], 1] }, { set: [['k'], 2] }],
    reads: [
      { own: { '/on': '~', '/k': 1 }, output: { k: 1, l: [{}] } },
      { own: { '/on': 1, '/k': 1, '/l': [0] }, output: { on: 1, k: 1 } },
      { own: { '/on': 1, '/k': 2, '/l': [0] }, output: { on: 1, k: 2 } },
    ],
  },
  'no rule at all': {
    schema: {
      type: 'object',
      properties: { on: NUMBER, k: NUMBER },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            l: {
              type: 'array',
              items: { type: 'object', properties: { u: NUMBER } },
            },
          },
        },
      ],
    },
    initial: { l: [{}], k: 1 },
    steps: [{ set: [['on'], 1] }],
    reads: [
      { own: { '/on': '~', '/k': 1 }, output: { k: 1, l: [{}] } },
      { own: { '/on': 1, '/k': 1, '/l': '~' }, output: { on: 1, k: 1 } },
    ],
  },
  'a formula beside a default': {
    schema: {
      type: 'object',
      properties: { on: NUMBER, k: NUMBER },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            l: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  u: { ...NUMBER, default: 5, controls: { derived: '/k + 1' } },
                },
              },
            },
          },
        },
      ],
    },
    initial: { l: [{}], k: 1 },
    steps: [{ set: [['on'], 1] }],
    reads: [
      { own: { '/on': '~', '/k': 1 }, output: { k: 1, l: [{}] } },
      { own: { '/on': 1, '/k': 1, '/l': [0] }, output: { on: 1, k: 1 } },
    ],
  },
  'a formula without a result': {
    schema: {
      type: 'object',
      properties: { on: NUMBER, k: NUMBER },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            l: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  u: { ...NUMBER, controls: { derived: '/none + 1' } },
                },
              },
            },
          },
        },
      ],
    },
    initial: { l: [{}], k: 1 },
    steps: [{ set: [['on'], 1] }],
    reads: [
      { own: { '/on': '~', '/k': 1 }, output: { k: 1, l: [{}] } },
      { own: { '/on': 1, '/k': 1, '/l': '~' }, output: { on: 1, k: 1 } },
    ],
  },
  'a formula in a list of lists that a formula outside reads': {
    schema: {
      type: 'object',
      properties: {
        k: NUMBER,
        on: NUMBER,
        read: { ...NUMBER, controls: { derived: '/rows/0/0/p' } },
      },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            rows: {
              type: 'array',
              items: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    p: NUMBER,
                    f: { ...NUMBER, controls: { derived: '/k + 1' } },
                  },
                },
              },
            },
          },
        },
      ],
    },
    initial: { k: 3, on: 0, rows: [[{ p: 2 }, { p: 3 }], []] },
    steps: [{ set: [['on'], 1] }, { merge: { rows: [[{ p: 3 }]] } }],
    reads: [
      {
        own: { '/k': 3, '/on': 0, '/read': 2 },
        output: { k: 3, on: 0, read: 2, rows: [[{ p: 2 }, { p: 3 }], []] },
      },
      {
        own: { '/k': 3, '/on': 1, '/read': 2, '/rows': [0] },
        output: { k: 3, on: 1, read: 2 },
      },
      {
        own: {
          '/k': 3,
          '/on': 1,
          '/read': 3,
          '/rows': [1],
          '/rows/0': [1],
          '/rows/0/0': {},
          '/rows/0/0/p': 3,
          '/rows/0/0/f': 4,
        },
        output: { k: 3, on: 1, read: 3, rows: [[{ p: 3, f: 4 }]] },
      },
    ],
  },
  'a handler that writes outside the row': {
    schema: {
      type: 'object',
      properties: {
        k: { ...NUMBER },
        log: NUMBER,
        a: {
          type: 'array',
          prefixItems: [{ type: 'object', properties: {} }],
          items: {
            type: 'object',
            properties: {
              l: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    p: { ...NUMBER },
                    f: { ...NUMBER, controls: { derived: '/k + 1' } },
                  },
                },
              },
            },
          },
        },
      },
    },
    initial: { k: 2, a: [{ l: [{ p: 1 }] }] },
    steps: [{ insert: ['a', 0, {}] }, { set: [['k'], 7] }],
    inject: {
      '#/properties/a/items/properties/l/items/properties/p': [
        { when: '', write: { '/log': 11 } },
      ],
    },
    reads: [
      {
        own: { '/k': 2, '/log': '~', '/a': [1], '/a/0': {} },
        output: { k: 2, a: [{ l: [{ p: 1 }] }] },
      },
      {
        own: {
          '/k': 2,
          '/log': 11,
          '/a': [2],
          '/a/0': {},
          '/a/1': {},
          '/a/1/l': [0],
        },
        output: { k: 2, log: 11, a: [{}, {}] },
      },
      {
        own: {
          '/k': 7,
          '/log': 11,
          '/a': [2],
          '/a/0': {},
          '/a/1': {},
          '/a/1/l': [0],
        },
        output: { k: 7, log: 11, a: [{}, {}] },
      },
    ],
  },
  'a handler that writes past the end of a hidden list before it gives the list':
    {
      schema: {
        type: 'object',
        properties: {
          k: { ...NUMBER },
          o: {
            type: ['object', 'null'],
            properties: {
              l: {
                type: 'array',
                items: { type: 'object', properties: { v: NUMBER } },
              },
            },
          },
        },
      },
      initial: { k: 2, o: null },
      steps: [{ set: [['k'], 0] }],
      inject: {
        '#/properties/k': [
          {
            when: 0,
            write: { '/o/l/0/v': { clear: 1 }, '/o/l': { give: [{ v: 8 }] } },
          },
        ],
      },
      reads: [
        { own: { '/k': 2, '/o': null }, output: { k: 2, o: null } },
        {
          own: { '/k': 0, '/o': {}, '/o/l': [1], '/o/l/0': {}, '/o/l/0/v': 8 },
          output: { k: 0, o: { l: [{ v: 8 }] } },
        },
      ],
    },
  'a handler that gives a hidden list before it writes past the end': {
    schema: {
      type: 'object',
      properties: {
        k: { ...NUMBER },
        o: {
          type: ['object', 'null'],
          properties: {
            l: {
              type: 'array',
              items: { type: 'object', properties: { v: NUMBER } },
            },
          },
        },
      },
    },
    initial: { k: 2, o: null },
    steps: [{ set: [['k'], 0] }],
    inject: {
      '#/properties/k': [
        { when: 0, write: { '/o/l': { give: [{ v: 8 }] }, '/o/l/1/v': 5 } },
      ],
    },
    reads: [
      { own: { '/k': 2, '/o': null }, output: { k: 2, o: null } },
      {
        own: { '/k': 0, '/o': {}, '/o/l': [1], '/o/l/0': {}, '/o/l/0/v': 8 },
        output: { k: 0, o: { l: [{ v: 8 }] } },
      },
    ],
  },
  'a handler that writes to a row of a list the input protects': {
    schema: {
      type: 'object',
      properties: {
        k: { ...NUMBER },
        l: {
          type: 'array',
          items: { type: 'object', properties: { v: NUMBER } },
        },
      },
    },
    initial: { k: 0, l: [] },
    steps: [{ set: [['k'], 3] }],
    inject: {
      '#/properties/k': [
        { write: { '/l': { give: [{ v: 8 }] }, '/l/0/v': 5 } },
      ],
    },
    reads: [
      { own: { '/k': 0, '/l': [0] }, output: { k: 0 } },
      {
        own: { '/k': 3, '/l': [1], '/l/0': {}, '/l/0/v': 5 },
        output: { k: 3, l: [{ v: 5 }] },
      },
    ],
  },
  'a handler that empties a list the input protects before it writes to a row':
    {
      schema: {
        type: 'object',
        properties: {
          k: { ...NUMBER },
          l: {
            type: 'array',
            items: { type: 'object', properties: { v: NUMBER } },
          },
        },
      },
      initial: { k: 3, l: [{}, {}] },
      steps: [{ set: [['k'], 1] }],
      inject: {
        '#/properties/k': [{ write: { '/l': { give: [] }, '/l/0/v': 5 } }],
      },
      reads: [
        {
          own: {
            '/k': 3,
            '/l': [2],
            '/l/0': {},
            '/l/0/v': '~',
            '/l/1': {},
            '/l/1/v': '~',
          },
          output: { k: 3, l: [{}, {}] },
        },
        { own: { '/k': 1, '/l': [0] }, output: { k: 1 } },
      ],
    },
  'a formula of a fragment whose condition reads a list in the row': {
    schema: {
      type: 'object',
      properties: { on: NUMBER, k: NUMBER },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            l: {
              type: 'array',
              items: {
                type: 'object',
                properties: { m: { type: 'array', items: NUMBER } },
                allOf: [
                  {
                    controls: { active: './m/0 === 1' },
                    properties: {
                      w: { ...NUMBER, controls: { derived: '/k + 1' } },
                    },
                  },
                ],
              },
            },
          },
        },
      ],
    },
    initial: { on: 0, k: 1, l: [{ m: [1, 2] }] },
    steps: [{ set: [['on'], 1] }],
    reads: [
      {
        own: { '/on': 0, '/k': 1 },
        output: { on: 0, k: 1, l: [{ m: [1, 2] }] },
      },
      { own: { '/on': 1, '/k': 1, '/l': [0] }, output: { on: 1, k: 1 } },
    ],
  },
  'a condition outside that reads a row the list gets as it appears': {
    schema: {
      type: 'object',
      properties: {
        on: NUMBER,
        r: { ...NUMBER, default: 7, controls: { active: '/l/0/v === 2' } },
      },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            l: {
              type: 'array',
              items: { type: 'object', properties: { v: NUMBER } },
            },
          },
        },
      ],
    },
    initial: { on: 0, l: [] },
    steps: [{ merge: { on: 1, l: [{ v: 1 }] } }, { set: [['l', 0, 'v'], 2] }],
    reads: [
      { own: { '/on': 0 }, output: { on: 0, l: [] } },
      {
        own: { '/on': 1, '/l': [1], '/l/0': {}, '/l/0/v': 1 },
        output: { on: 1, l: [{ v: 1 }] },
      },
      {
        own: { '/on': 1, '/r': 7, '/l': [1], '/l/0': {}, '/l/0/v': 2 },
        output: { on: 1, r: 7, l: [{ v: 2 }] },
      },
    ],
  },
  'a handler that writes past the end of an absent list': {
    schema: {
      type: 'object',
      properties: {
        k: { ...NUMBER },
        l: {
          type: 'array',
          items: { type: 'object', properties: { v: NUMBER } },
        },
      },
    },
    initial: { k: 0 },
    steps: [{ set: [['k'], 1] }],
    inject: { '#/properties/k': [{ when: 1, write: { '/l/0/v': 5 } }] },
    reads: [
      { own: { '/k': 0, '/l': '~' }, output: { k: 0 } },
      { own: { '/k': 1, '/l': [0] }, output: { k: 1 } },
    ],
  },
};

it.each(Object.entries(FORMS))(
  'settles %s as the model answers',
  (name, form) => {
    expect(judgeModelAnswer({ name, ...form })).toEqual({ kind: 'same' });
    expect(rebuildAnswerForm({ name, ...form })).toEqual({
      inputs: form.reads.length,
      differences: [],
    });
  },
);

/** The list loses its row and gets one from its default, which the row the layout chose takes. */
it('reads the present declarations of a row that a default fills', () => {
  const form = {
    schema: {
      type: 'object',
      properties: { on: NUMBER },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            l: {
              type: 'array',
              default: [{ v: 1 }],
              items: {
                type: 'object',
                properties: { v: NUMBER },
                allOf: [
                  {
                    controls: { active: '/on === 1' },
                    properties: {
                      v: { title: 'B' },
                      w: { ...NUMBER, default: 3 },
                    },
                    required: ['v'],
                  },
                ],
              },
            },
          },
        },
      ],
    },
    initial: { on: 0, l: [{ v: 2 }] },
    steps: [{ set: [['on'], 1] }],
  };
  expect(rebuildAnswerForm({ name: 0, reads: [], ...form })).toEqual({
    inputs: 2,
    differences: [],
  });
});

it('asks the formula of a row without a value once', () => {
  const look = vi.fn((value: number) => value);
  const root = buildFieldNodeTree({
    jsonSchema: {
      type: 'object',
      properties: { on: NUMBER, k: { ...NUMBER } },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            l: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  u: { ...NUMBER, controls: { derived: '@.look(/k)' } },
                },
              },
            },
          },
        },
      ],
    },
    defaultValue: { on: 0, k: 1, l: [{}] },
    context: { look },
  });
  mountFieldNode(root);
  root.find('/on')?.setValue(1);
  expect(look.mock.calls).toEqual([[1]]);
  expect(root.find('/l')?.value).toEqual([]);
  root.find('/k')?.setValue(2);
  expect(look.mock.calls).toEqual([[1]]);
});
