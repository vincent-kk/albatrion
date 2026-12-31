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
import { listReaderDifferences } from './fixtures/rebuiltForm/utils/listReaderDifferences';
import { readInstanceTree } from './fixtures/rebuiltForm/utils/readInstanceTree';

const NUMBER = { type: 'number' };
type Form = Pick<ModelAnswer, 'schema' | 'initial' | 'steps' | 'inject'>;

/** Small forms, one per part of a form that is kept between inputs. */
const FORMS: Record<string, Form> = {
  'a condition in a row that comes into a hidden list with the object around it': {
    schema: {
      type: 'object',
      properties: {
        box: {
          type: 'object',
          properties: {
            h: NUMBER,
            rows: {
              type: 'array',
              controls: { active: '../h === 1' },
              items: {
                type: 'object',
                properties: {
                  h: NUMBER,
                  x: { ...NUMBER, controls: { active: '../h === 1' } },
                },
              },
            },
          },
        },
      },
    },
    initial: {},
    steps: [
      { merge: { box: { rows: [{ h: 1, x: 2 }] } } },
      { set: [['box', 'h'], 1] },
    ],
  },
  'flags of fields that hide and show, alone, in rows and below a recursion': {
    schema: {
      type: 'object',
      properties: {
        on: NUMBER,
        h: NUMBER,
        x: {
          ...NUMBER,
          controls: { active: '../on === 1', readOnly: '../h === 1' },
        },
        rows: {
          type: 'array',
          controls: { active: '../on === 1', visible: '../h !== 3' },
          items: { $ref: '#/$defs/D' },
        },
      },
      $defs: {
        D: {
          type: 'object',
          properties: {
            h: NUMBER,
            x: {
              ...NUMBER,
              controls: { visible: '../h !== 1', disabled: '/h === 2' },
            },
            next: {
              type: 'array',
              controls: { active: '../h === 1' },
              items: { $ref: '#/$defs/D' },
            },
          },
        },
      },
    },
    initial: { on: 0, h: 1, x: 1, rows: [{ h: 1, x: 2, next: [{ x: 3 }] }] },
    steps: [
      { set: [['h'], 2] },
      { set: [['on'], 1] },
      { set: [['rows', 0, 'h'], 0] },
      { set: [['h'], 1] },
      { set: [['rows', 0, 'h'], 1] },
      { set: [['on'], 0] },
      { set: [['h'], 2] },
      { set: [['on'], 1] },
    ],
  },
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

/** Open a form and give the state its engine settled. */
function mountAnswerForm(form: Form & Pick<ModelAnswer, 'name'>) {
  const root = openAnswerForm({ reads: [], ...form });
  if (typeof root === 'string') throw new Error(root);
  let engineState: EngineState | undefined;
  const stop = observeEngineOperations((engine) => () => {
    engineState = readEngineState(engine);
  });
  try {
    mountFieldNode(root);
  } finally {
    stop();
  }
  return engineState!.state!;
}

it('finds stray readers, cells and watches in a recursive form', () => {
  const state = mountAnswerForm({
    name: 'recursive registrations',
    schema: {
      type: 'object',
      properties: { rows: { type: 'array', items: { $ref: '#' } } },
    },
    initial: { rows: [{}] },
    steps: [],
  });
  expect(state.template.some(({ isRecursive }) => isRecursive)).toBe(true);
  const tree = readInstanceTree(state);
  expect(listReaderDifferences(state, tree)).toEqual([]);
  state.extReaders[0] = new Set([0]);
  state.cellReaders[0] = new Set([0]);
  state.watch[0] = new Map([[0, [0]]]);
  expect(listReaderDifferences(state, tree)).toEqual([
    expect.stringMatching(/^readers of 0:/),
    expect.stringMatching(/^cells that read 0:/),
    expect.stringMatching(/^cells that pass 0:/),
  ]);
});

it('finds an answer that an instance took from another occurrence than its place', () => {
  const state = mountAnswerForm({
    name: 'answers of places',
    schema: {
      type: 'object',
      properties: { a: NUMBER, b: NUMBER },
      allOf: ['./a === 1', './b === 1'].map((active) => ({
        controls: { active },
        properties: { top: { $ref: '#/$defs/N' } },
      })),
      $defs: {
        N: {
          type: ['object', 'null'],
          properties: { v: NUMBER, next: { $ref: '#/$defs/N' } },
        },
      },
    },
    initial: { a: 1, b: 0, top: { v: 1, next: { v: 2, next: null } } },
    steps: [],
  });
  const tree = readInstanceTree(state);
  expect(listReaderDifferences(state, tree)).toEqual([]);
  const holders = tree.maps.filter(({ forwardedAnswers }) => forwardedAnswers);
  expect(holders.length).toBeGreaterThan(1);
  const map = holders.at(-1)!;
  const [[local, supplier]] = map.forwardedAnswers!;
  const id = map[local]!;
  map.forwardedAnswers!.set(local, id);
  expect(listReaderDifferences(state, tree)).toEqual([
    expect.stringMatching(new RegExp(`^place that answers ${id}:`)),
  ]);
  map.forwardedAnswers!.set(local, supplier);
  state.solved[id] = undefined;
  expect(listReaderDifferences(state, tree)).toEqual([
    expect.stringMatching(new RegExp(`^answer of ${id}:`)),
  ]);
});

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
