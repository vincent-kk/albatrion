import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { judgeModelAnswer } from '@/schema-form/core/engine/__tests__/fixtures/judgeModelAnswer';
import type { ModelAnswer } from '@/schema-form/core/engine/__tests__/fixtures/modelAnswers';
import { isArrayNode } from '@/schema-form/core/surface';

import { rebuildAnswerForm } from '../../../../__tests__/readings/fixtures/rebuildAnswerForm';

const NUMBER = { type: 'number' } as const;

/**
 * Forms whose input writes what nothing reads yet and shows a list whose rows read it, with the answers of the Lean model.
 * `s` keeps what it computed from `p`, so a row that saw the former value for a single step tells it.
 */
const FORMS: Record<string, Omit<ModelAnswer, 'name'>> = {
  'an object': {
    schema: {
      type: 'object',
      properties: {
        on: NUMBER,
        box: { type: 'object', properties: { a: NUMBER } },
        rd: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              p: {
                type: 'number',
                default: 1,
                controls: { active: '/box === undefined' },
              },
              s: { type: 'number', controls: { derived: '../p + 1' } },
            },
          },
          controls: { active: '/on === 1' },
        },
      },
    },
    initial: { on: 0, box: {} },
    steps: [
      { merge: { on: 1, box: { a: 5 }, rd: [{}] } },
      { merge: { on: 0, box: {}, rd: [{}, {}] } },
      { merge: { on: 1, rd: [{}] } },
    ],
    reads: [
      { own: { '/on': 0, '/box': {}, '/box/a': '~' }, output: { on: 0 } },
      {
        own: {
          '/on': 1,
          '/box': {},
          '/box/a': 5,
          '/rd': [1],
          '/rd/0': {},
          '/rd/0/s': '~',
        },
        output: { on: 1, box: { a: 5 }, rd: [{}] },
      },
      {
        own: { '/on': 0, '/box': {}, '/box/a': 5 },
        output: { on: 0, box: { a: 5 } },
      },
      {
        own: {
          '/on': 1,
          '/box': {},
          '/box/a': 5,
          '/rd': [1],
          '/rd/0': {},
          '/rd/0/s': '~',
        },
        output: { on: 1, box: { a: 5 }, rd: [{}] },
      },
    ],
  },
  'a list': {
    schema: {
      type: 'object',
      properties: {
        on: NUMBER,
        l: { type: 'array', items: NUMBER },
        rd: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              p: {
                type: 'number',
                default: 1,
                controls: { active: '/l === undefined' },
              },
              s: { type: 'number', controls: { derived: '../p + 1' } },
            },
          },
          controls: { active: '/on === 1' },
        },
      },
    },
    initial: { on: 0, l: [] },
    steps: [
      { merge: { on: 1, l: [4], rd: [{}] } },
      { merge: { on: 0, l: [], rd: [{}, {}] } },
      { merge: { on: 1, rd: [{}] } },
    ],
    reads: [
      { own: { '/on': 0, '/l': [0] }, output: { on: 0 } },
      {
        own: {
          '/on': 1,
          '/l': [1],
          '/l/0': 4,
          '/rd': [1],
          '/rd/0': {},
          '/rd/0/s': '~',
        },
        output: { on: 1, l: [4], rd: [{}] },
      },
      { own: { '/on': 0, '/l': [0] }, output: { on: 0 } },
      {
        own: {
          '/on': 1,
          '/l': [0],
          '/rd': [1],
          '/rd/0': {},
          '/rd/0/p': 1,
          '/rd/0/s': 2,
        },
        output: { on: 1, rd: [{ p: 1, s: 2 }] },
      },
    ],
  },
  'an object in a row': {
    schema: {
      type: 'object',
      properties: {
        on: NUMBER,
        outer: {
          type: 'array',
          items: {
            type: 'object',
            properties: { box: { type: 'object', properties: { a: NUMBER } } },
          },
        },
        rd: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              p: {
                type: 'number',
                default: 1,
                controls: { active: '/outer/0/box === undefined' },
              },
              s: { type: 'number', controls: { derived: '../p + 1' } },
            },
          },
          controls: { active: '/on === 1' },
        },
      },
    },
    initial: { on: 0, outer: [{ box: {} }] },
    steps: [
      { merge: { on: 1, outer: [{ box: { a: 5 } }], rd: [{}] } },
      { merge: { on: 0, outer: [{ box: {} }], rd: [{}, {}] } },
      { merge: { on: 1, rd: [{}] } },
    ],
    reads: [
      {
        own: {
          '/on': 0,
          '/outer': [1],
          '/outer/0': {},
          '/outer/0/box': {},
          '/outer/0/box/a': '~',
        },
        output: { on: 0, outer: [{}] },
      },
      {
        own: {
          '/on': 1,
          '/outer': [1],
          '/outer/0': {},
          '/outer/0/box': {},
          '/outer/0/box/a': 5,
          '/rd': [1],
          '/rd/0': {},
          '/rd/0/s': '~',
        },
        output: { on: 1, outer: [{ box: { a: 5 } }], rd: [{}] },
      },
      {
        own: {
          '/on': 0,
          '/outer': [1],
          '/outer/0': {},
          '/outer/0/box': {},
          '/outer/0/box/a': '~',
        },
        output: { on: 0, outer: [{}] },
      },
      {
        own: {
          '/on': 1,
          '/outer': [1],
          '/outer/0': {},
          '/outer/0/box': {},
          '/outer/0/box/a': '~',
          '/rd': [1],
          '/rd/0': {},
          '/rd/0/p': 1,
          '/rd/0/s': 2,
        },
        output: { on: 1, outer: [{}], rd: [{ p: 1, s: 2 }] },
      },
    ],
  },
  'an object in an object': {
    schema: {
      type: 'object',
      properties: {
        on: NUMBER,
        box: {
          type: 'object',
          properties: { in: { type: 'object', properties: { a: NUMBER } } },
        },
        rd: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              p: {
                type: 'number',
                default: 1,
                controls: { active: '/box === undefined' },
              },
              s: { type: 'number', controls: { derived: '../p + 1' } },
            },
          },
          controls: { active: '/on === 1' },
        },
      },
    },
    initial: { on: 0, box: { in: {} } },
    steps: [{ merge: { on: 1, box: { in: { a: 5 } }, rd: [{}] } }],
    reads: [
      {
        own: { '/on': 0, '/box': {}, '/box/in': {}, '/box/in/a': '~' },
        output: { on: 0 },
      },
      {
        own: {
          '/on': 1,
          '/box': {},
          '/box/in': {},
          '/box/in/a': 5,
          '/rd': [1],
          '/rd/0': {},
          '/rd/0/s': '~',
        },
        output: { on: 1, box: { in: { a: 5 } }, rd: [{}] },
      },
    ],
  },
};

it.each(Object.entries(FORMS))(
  'lets a new row read %s written by the same input',
  (name, form) => {
    const answer = { name, ...form };
    expect(judgeModelAnswer(answer)).toEqual({ kind: 'same' });
    expect(rebuildAnswerForm(answer).differences).toEqual([]);
  },
);

it('reads a list whose row lost what it held in the input that brings the reader', () => {
  const derived = 'Object.keys((/list)[0]).length';
  const inner = {
    type: 'array',
    items: { type: 'object', properties: {} },
  } as const;
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        list: {
          type: 'array',
          items: { type: 'object', properties: { inner } },
        },
        readers: {
          type: 'array',
          items: {
            type: 'object',
            properties: { d: { ...NUMBER, controls: { derived } } },
          },
        },
      },
    } as const,
    defaultValue: { list: [{ inner: [{}] }] },
  });
  root.setValue({ list: [{}], readers: [{}] });
  expect(root.outputValue).toEqual({ list: [{}], readers: [{ d: 0 }] });
});

const readList = (
  root: ReturnType<typeof nodeFromJSONSchema>,
  path: string,
) => {
  const node = root.find(path);
  if (!node || !isArrayNode(node)) throw new Error('Expected an array');
  return node;
};

it('reads the list of the first row again after its last reader left and another came', () => {
  const inner = {
    type: 'array',
    items: { type: 'object', properties: { v: NUMBER } },
  } as const;
  const derived = '((/outer/0/inner) || [])[0].v + 1';
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        outer: {
          type: 'array',
          items: { type: 'object', properties: { inner } },
        },
        readers: {
          type: 'array',
          items: {
            type: 'object',
            properties: { d: { ...NUMBER, controls: { derived } } },
          },
        },
      },
    },
    defaultValue: {
      outer: [{ inner: [{ v: 4 }] }, { inner: [{ v: 9 }] }],
      readers: [{}],
    },
  });
  const [outer, readers] = ['/outer', '/readers'].map((path) =>
    readList(root, path),
  );
  const read = () => root.find('/readers/0/d')?.value;
  expect(read()).toBe(5);
  void readers!.remove(0);
  root.find('/outer/0/inner/0/v')?.setValue(10);
  void readers!.insert(0, {});
  expect(read()).toBe(11);
  // The row nothing read moves to the place that is read, and back.
  root.find('/outer/1/inner/0/v')?.setValue(20);
  void outer!.remove(0);
  expect(read()).toBe(21);
  void outer!.insert(0, { inner: [{ v: 30 }] });
  expect(read()).toBe(31);
  root.find('/outer/1/inner/0/v')?.setValue(40);
  expect(read()).toBe(31);
  void outer!.remove(0);
  expect(read()).toBe(41);
  // One input takes the last reader away, another writes the list anew and brings a reader.
  void readers!.remove(0);
  root.setValue({ outer: [{ inner: [{ v: 7 }] }], readers: [{}] });
  expect(read()).toBe(8);
});

// The model tool takes no default that holds a row. The condition reads `v`, which shows again before the row is there.
it('shows an object to its first reader that left and returned before the reader came', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        on: NUMBER,
        mode: { ...NUMBER, controls: { derived: '/on' } },
        v: {
          type: 'object',
          properties: { a: NUMBER },
          controls: { active: '/mode !== 1' },
        },
        rows: {
          type: 'array',
          default: [{}],
          items: {
            type: 'object',
            properties: {
              p: {
                ...NUMBER,
                default: 1,
                controls: { active: '/v === undefined' },
              },
            },
          },
          controls: { active: '/mode === 2' },
        },
      },
    },
    defaultValue: { on: 0, mode: 0, v: { a: 1 } },
  });
  root.setValue({ on: 2, mode: 1, v: { a: 1 } });
  expect(root.outputValue).toEqual({
    on: 2,
    mode: 2,
    v: { a: 1 },
    rows: [{}],
  });
});
