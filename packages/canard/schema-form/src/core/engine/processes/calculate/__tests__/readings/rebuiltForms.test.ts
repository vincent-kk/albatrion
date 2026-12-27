import { expect, it } from 'vitest';

import type { ModelAnswer } from '@/schema-form/core/engine/__tests__/fixtures/modelAnswers';
import { openAnswerForm } from '@/schema-form/core/engine/__tests__/fixtures/openAnswerForm';
import { mountFieldNode } from '@/schema-form/core/surface';

import type { EngineState } from '../../structures/state/types/engineState';
import {
  observeEngineOperations,
  readEngineState,
} from '../fixtures/engineObservers';
import { rebuildAnswerForm } from './fixtures/rebuildAnswerForm';
import { listRebuildDifferences } from './fixtures/rebuiltForm/listRebuildDifferences';

const NUMBER = { type: 'number' };
type Form = Pick<ModelAnswer, 'schema' | 'initial' | 'steps' | 'inject'>;

/** Small forms, one per part of a form that is kept between inputs. */
const FORMS: Record<string, Form> = {
  'a condition that reads rows declared twice': {
    schema: {
      type: 'object',
      properties: {
        on: NUMBER,
        q: { ...NUMBER, controls: { active: '../s === undefined' } },
      },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: { s: { type: 'array', items: { type: 'string' } } },
        },
        {
          controls: { active: '/on !== 1' },
          properties: {
            s: {
              type: 'array',
              items: { type: 'object', properties: { x: NUMBER } },
            },
          },
        },
      ],
    },
    initial: { on: 1 },
    steps: [
      { merge: { on: 2, s: [{ x: 1, y: 2 }] } },
      { set: [['s', 0, 'x'], 3] },
      { remove: ['s', 0] },
    ],
  },
  'a default in place of a loaded value of another type': {
    schema: {
      type: 'object',
      properties: { on: NUMBER },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            s: {
              type: 'array',
              items: {
                type: 'object',
                properties: { x: NUMBER },
                allOf: [
                  {
                    controls: { active: './x === undefined' },
                    properties: { v: { ...NUMBER, default: 7 } },
                  },
                ],
              },
            },
          },
        },
        {
          controls: { active: '/on === 2' },
          properties: {
            s: { type: 'array', items: { type: 'array', items: NUMBER } },
          },
        },
      ],
    },
    initial: { on: 1, s: [[2, 2]] },
    steps: [{ push: ['s', { x: 1 }] }],
  },
  'a formula that reads a place and hidden values in rows': {
    schema: {
      type: 'object',
      properties: {
        first: { ...NUMBER, controls: { derived: '../rows/0/a' } },
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              a: NUMBER,
              b: { ...NUMBER, controls: { active: '../a === 2' } },
            },
          },
        },
      },
    },
    initial: { rows: [{ a: 1, b: 5, extra: 1 }] },
    steps: [
      { insert: ['rows', 0, { a: 2, b: 6 }] },
      { set: [['rows', 1, 'a'], 2] },
      { remove: ['rows', 0] },
    ],
  },
  'a field that leaves and returns under another declaration in one input': {
    schema: {
      type: 'object',
      properties: {
        on: NUMBER,
        mode: { ...NUMBER, controls: { derived: '../on' } },
        v: { ...NUMBER, title: 'A', controls: { active: '/on === /mode' } },
        w: { ...NUMBER, controls: { active: '/on === /mode' } },
      },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: { v: { title: 'B' } },
          required: ['v', 'w'],
        },
      ],
    },
    initial: { on: 0, mode: 0, v: 3, w: 4 },
    steps: [{ merge: { on: 1 } }, { merge: { on: 0 } }],
  },
  'a handler that writes another field': {
    schema: {
      type: 'object',
      // Two objects: the handler is put into the declaration of `a`, which a shared one would give `b` as well.
      properties: { a: { ...NUMBER }, b: NUMBER },
    },
    initial: { a: 1 },
    steps: [{ set: ['a', 2] }, { set: ['b', 7] }, { merge: { a: 4 } }],
    inject: { '/properties/a': [{ write: { '../b': { add: 1 } } }] },
  },
};

it.each(Object.entries(FORMS))(
  'holds what it derives again in a form with %s',
  (name, form) => {
    expect(rebuildAnswerForm({ name, reads: [], ...form })).toEqual({
      inputs: 1 + form.steps.length,
      differences: [],
    });
  },
);

it('names a definition that changed in place below its frozen outside', () => {
  const [[name, form]] = Object.entries(FORMS) as [[string, Form]];
  const root = openAnswerForm({ name, reads: [], ...form });
  let engineState: EngineState | undefined;
  const stop = observeEngineOperations((engine) => () => {
    engineState = readEngineState(engine);
  });
  mountFieldNode(root as any);
  stop();
  expect(listRebuildDifferences(engineState!)).toEqual([]);

  const { authored } = engineState!.readings.get(0)!.edge;
  const { schema } = authored.blueprint.fragments[0]!;
  expect([Object.isFrozen(authored), Object.isFrozen(schema)]).toEqual([
    true,
    false,
  ]);
  Object.assign(schema, { title: 'changed' });
  expect(listRebuildDifferences(engineState!)).toEqual([
    expect.stringMatching(/definition .*schema$/),
  ]);
});
