import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import {
  type FieldNode,
  SetValueOption,
  buildFieldNodeTree,
  isArrayNode,
  mountFieldNode,
} from '@/schema-form/core/surface';

import {
  observeEngineOperations,
  readEngineState,
} from '../../../../__tests__/fixtures/engineObservers';
import type { Calculator } from '../../../../structures/contract/types/calculator';
import { retireItem } from '../../utils/instances/retireItem';
import { OccurrenceList } from '../../utils/lists/OccurrenceList';
import { applyLayout } from '../utils/structure/applyLayout';

/** A list of a settlement can hold a row that has ended since: handled again, it would give its number back twice. */
it('neither gives out nor shows an entry that ended before its turn, and gives out one that came meanwhile', () => {
  const engines: Calculator[] = [];
  const stop = observeEngineOperations((engine) => void engines.push(engine));
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: { inner: { type: 'array', items: { type: 'number' } } },
          },
        },
      },
    },
    defaultValue: { rows: [{ inner: [1] }] },
  });
  stop();
  const state = readEngineState(engines[0]!).state!;
  const row = state.items.find((rows) => rows?.length === 1)![0]!;
  const inner = state.instanceMap[row]!.find((id) => state.items[id])!;
  const below = state.items[inner]![0]!;
  const waiting = new OccurrenceList([1, 0, row, inner, below]);
  const taken: number[] = [];
  const take = (_: unknown, id: number) => {
    taken.push(id);
    if (id !== 0) return;
    retireItem(state, row);
    waiting.add(2);
  };
  waiting.takeEach(state, take, undefined, (entry) => entry !== 1);
  expect(taken).toEqual([0, 2]);
  expect([...waiting]).toEqual([1]);
  state.work.layoutQueue.add(row);
  applyLayout(state, [], false);
  expect(state.live[row]).toBe(false);
});

it('decides no condition of a row that has ended, and keeps none of it for the next input', () => {
  const number = { type: 'number' } as const;
  const engines: Calculator[] = [];
  const stop = observeEngineOperations((engine) => void engines.push(engine));
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { on: number, x: { ...number, default: 5 } },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            u: {
              type: 'array',
              prefixItems: [
                {
                  type: 'object',
                  properties: {
                    w: { ...number, controls: { active: '(/u).length > 1' } },
                  },
                },
                {
                  type: 'object',
                  properties: {
                    d: { ...number, controls: { derived: '/x + 1' } },
                  },
                },
              ],
            },
          },
        },
      ],
    },
    defaultValue: { u: [[], {}] },
  });
  stop();
  // The formula takes the value of `/u` away, so the condition would read the length of nothing after its row ended.
  root.setValue({ on: 1 }, SetValueOption.Merge);
  expect(readEngineState(engines[0]!).state!.pendingRules.size).toBe(0);
});

it('reports what a condition threw while its row stood, although it would not throw after the row ended', () => {
  const number = { type: 'number' } as const;
  const w = {
    ...number,
    controls: { active: '/u !== undefined && (/s).a === 1' },
  };
  const d = { ...number, controls: { derived: '/x + 1' } };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        x: { ...number, default: 5 },
        on: number,
        s: { type: 'object', properties: { a: number } },
      },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            u: {
              type: 'array',
              prefixItems: [
                { type: 'object', properties: { w } },
                { type: 'object', properties: { w, d } },
              ],
            },
          },
        },
      ],
    },
    defaultValue: { u: [[], {}] },
  });
  const failure = (path: string) =>
    expect.objectContaining({ details: expect.objectContaining({ path }) });
  // The formula takes the value of `/u` away, and without it the condition ends before it reads `/s`.
  expect(() => root.setValue({ on: 1 }, SetValueOption.Merge)).toThrow(
    expect.objectContaining({
      details: { errors: [failure('/u/0/w'), failure('/u/1/w')] },
    }),
  );
  expect(root.outputValue).toEqual({ x: 5, on: 1 });
});

it('decides no presentation rule of a row that a handler took away', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        n: { type: 'number', controls: { inject: () => ({ '/rows': [] }) } },
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              a: {
                type: 'number',
                controls: { visible: '/n === 1 || (/rows/0).a > 1' },
              },
            },
          },
        },
      },
    },
    defaultValue: { n: 1, rows: [{ a: 1 }] },
  });
  // The rule waits since `/n` changed; its row is gone when it is decided, and it would read a field of nothing.
  root.find('/n')!.setValue(0);
  expect(root.outputValue).toEqual({ n: 0 });
});

it('runs no rule for a new row because the rule of an ended one threw in the input before', () => {
  const root = buildFieldNodeTree({
    jsonSchema: {
      type: 'object',
      properties: { x: { type: 'number', default: 5 } },
      allOf: [
        {
          controls: { active: '/x === 5' },
          properties: {
            u: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  w: { type: 'number', controls: { derived: '(/s).a + 1' } },
                },
              },
            },
          },
        },
      ],
    },
    defaultValue: { u: [{}, null] },
  }) as FieldNode;
  // The rule throws while its row stands. The next input gives the number of that row to one
  // that brings its own value, so the rule has nothing to supply.
  expect(() => mountFieldNode(root)).toThrow('Derive expression failed');
  const rows = root.find('/u')!;
  if (!isArrayNode(rows)) throw new Error('Expected a list');
  rows.insert(0, { w: 1 });
  expect(root.outputValue).toEqual({ x: 5, u: [{ w: 1 }] });
});
