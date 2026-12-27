import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { judgeModelAnswer } from '@/schema-form/core/engine/__tests__/fixtures/judgeModelAnswer';
import type { ModelAnswer } from '@/schema-form/core/engine/__tests__/fixtures/modelAnswers';

import { rebuildAnswerForm } from '../../../../../__tests__/readings/fixtures/rebuildAnswerForm';

const NUMBER = { type: 'number' } as const;

/**
 * Forms whose rule reads a list as a whole and stops in the input that writes the list, with the answers of the Lean model.
 * The list passes through a value without its default before it holds what it held.
 */
const FORMS: Record<string, Omit<ModelAnswer, 'name'>> = {
  'its row ends': {
    schema: {
      type: 'object',
      properties: {
        rows: { type: 'array', items: { type: 'number', default: 4 } },
        readers: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              p: {
                type: 'number',
                default: 1,
                controls: { active: '/rows === undefined' },
              },
            },
          },
        },
      },
    },
    initial: { rows: [null], readers: [{}] },
    steps: [
      { merge: { rows: [null], readers: [] } },
      { merge: { readers: [{}] } },
      { merge: { rows: [null], readers: [] } },
    ],
    reads: [
      {
        own: { '/rows': [1], '/rows/0': 4, '/readers': [1], '/readers/0': {} },
        output: { rows: [4], readers: [{}] },
      },
      {
        own: { '/rows': [1], '/rows/0': 4, '/readers': [0] },
        output: { rows: [4] },
      },
      {
        own: { '/rows': [1], '/rows/0': 4, '/readers': [1], '/readers/0': {} },
        output: { rows: [4], readers: [{}] },
      },
      {
        own: { '/rows': [1], '/rows/0': 4, '/readers': [0] },
        output: { rows: [4] },
      },
    ],
  },
  'its place takes another type': {
    schema: {
      type: 'object',
      properties: {
        on: NUMBER,
        rows: { type: 'array', items: { type: 'number', default: 4 } },
      },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            readers: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  p: {
                    type: 'number',
                    default: 1,
                    controls: { active: '/rows === undefined' },
                  },
                },
              },
            },
          },
        },
        { controls: { active: '/on === 2' }, properties: { readers: NUMBER } },
      ],
    },
    initial: { on: 1, rows: [null], readers: [{}] },
    steps: [
      { merge: { on: 2, rows: [null], readers: 3 } },
      { merge: { on: 1, readers: [{}] } },
      { merge: { on: 2, rows: [null], readers: 3 } },
    ],
    reads: [
      {
        own: {
          '/on': 1,
          '/rows': [1],
          '/rows/0': 4,
          '/readers': [1],
          '/readers/0': {},
        },
        output: { on: 1, rows: [4], readers: [{}] },
      },
      {
        own: { '/on': 2, '/rows': [1], '/rows/0': 4, '/readers': 3 },
        output: { on: 2, rows: [4], readers: 3 },
      },
      {
        own: {
          '/on': 1,
          '/rows': [1],
          '/rows/0': 4,
          '/readers': [1],
          '/readers/0': {},
        },
        output: { on: 1, rows: [4], readers: [{}] },
      },
      {
        own: { '/on': 2, '/rows': [1], '/rows/0': 4, '/readers': 3 },
        output: { on: 2, rows: [4], readers: 3 },
      },
    ],
  },
  'a condition hides its list': {
    schema: {
      type: 'object',
      properties: {
        on: NUMBER,
        rows: { type: 'array', items: { type: 'number', default: 4 } },
        readers: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              p: {
                type: 'number',
                default: 1,
                controls: { active: '/rows === undefined' },
              },
            },
          },
          controls: { active: '/on === 1' },
        },
      },
    },
    initial: { on: 1, rows: [null], readers: [{}] },
    steps: [
      { merge: { on: 0, rows: [null], readers: [{}] } },
      { merge: { on: 1 } },
      { merge: { on: 0, rows: [null] } },
    ],
    reads: [
      {
        own: {
          '/on': 1,
          '/rows': [1],
          '/rows/0': 4,
          '/readers': [1],
          '/readers/0': {},
        },
        output: { on: 1, rows: [4], readers: [{}] },
      },
      {
        own: { '/on': 0, '/rows': [1], '/rows/0': 4 },
        output: { on: 0, rows: [4] },
      },
      {
        own: {
          '/on': 1,
          '/rows': [1],
          '/rows/0': 4,
          '/readers': [1],
          '/readers/0': {},
        },
        output: { on: 1, rows: [4], readers: [{}] },
      },
      {
        own: { '/on': 0, '/rows': [1], '/rows/0': 4 },
        output: { on: 0, rows: [4] },
      },
    ],
  },
  'its position cell follows another row': {
    schema: {
      type: 'object',
      properties: {
        outer: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              l: { type: 'array', items: { type: 'number', default: 4 } },
            },
          },
        },
        see: {
          type: 'number',
          default: 1,
          controls: { active: '/outer/0/l === undefined' },
        },
      },
    },
    initial: { outer: [{ l: [null] }, { l: [null] }] },
    steps: [
      { insert: [['outer'], 0, { l: [null] }] },
      { set: [['outer', 1, 'l'], [null]] },
      { remove: [['outer'], 0] },
      { merge: { outer: [{ l: [null] }, { l: [null] }, { l: [null] }] } },
    ],
    reads: [
      {
        own: {
          '/outer': [2],
          '/outer/0': {},
          '/outer/0/l': [1],
          '/outer/0/l/0': 4,
          '/outer/1': {},
          '/outer/1/l': [1],
          '/outer/1/l/0': 4,
        },
        output: { outer: [{ l: [4] }, { l: [4] }] },
      },
      {
        own: {
          '/outer': [3],
          '/outer/0': {},
          '/outer/0/l': [1],
          '/outer/0/l/0': 4,
          '/outer/1': {},
          '/outer/1/l': [1],
          '/outer/1/l/0': 4,
          '/outer/2': {},
          '/outer/2/l': [1],
          '/outer/2/l/0': 4,
        },
        output: { outer: [{ l: [4] }, { l: [4] }, { l: [4] }] },
      },
      {
        own: {
          '/outer': [3],
          '/outer/0': {},
          '/outer/0/l': [1],
          '/outer/0/l/0': 4,
          '/outer/1': {},
          '/outer/1/l': [1],
          '/outer/1/l/0': 4,
          '/outer/2': {},
          '/outer/2/l': [1],
          '/outer/2/l/0': 4,
        },
        output: { outer: [{ l: [4] }, { l: [4] }, { l: [4] }] },
      },
      {
        own: {
          '/outer': [2],
          '/outer/0': {},
          '/outer/0/l': [1],
          '/outer/0/l/0': 4,
          '/outer/1': {},
          '/outer/1/l': [1],
          '/outer/1/l/0': 4,
        },
        output: { outer: [{ l: [4] }, { l: [4] }] },
      },
      {
        own: {
          '/outer': [3],
          '/outer/0': {},
          '/outer/0/l': [1],
          '/outer/0/l/0': 4,
          '/outer/1': {},
          '/outer/1/l': [1],
          '/outer/1/l/0': 4,
          '/outer/2': {},
          '/outer/2/l': [1],
          '/outer/2/l/0': 4,
        },
        output: { outer: [{ l: [4] }, { l: [4] }, { l: [4] }] },
      },
    ],
  },
};

it.each(Object.entries(FORMS))(
  'commits the whole value of a list whose reader leaves because %s',
  (name, form) => {
    const answer = { name, ...form };
    expect(judgeModelAnswer(answer)).toEqual({ kind: 'same' });
    expect(rebuildAnswerForm(answer).differences).toEqual([]);
  },
);

it('commits what a formula wrote after the reader of the object left', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        on: NUMBER,
        box: {
          type: 'object',
          properties: {
            a: { ...NUMBER, controls: { derived: '/on * 0 + 4' } },
          },
        },
        readers: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              d: { ...NUMBER, controls: { derived: '((/box) || {}).a + 1' } },
            },
          },
        },
      },
    },
    defaultValue: { on: 1, box: {}, readers: [{}] },
  });
  const before = root.find('/box')?.outputValue;
  root.setValue({ on: 2, box: { a: 9 }, readers: [] });
  expect(root.find('/box/a')?.value).toBe(4);
  expect(root.outputValue).toEqual({ on: 2, box: { a: 4 } });
  expect(root.find('/box')?.outputValue).toBe(before);
});
