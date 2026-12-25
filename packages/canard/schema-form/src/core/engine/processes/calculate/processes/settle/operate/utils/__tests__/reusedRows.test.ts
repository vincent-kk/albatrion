import { expect, it } from 'vitest';

import { createState } from '../createState';
import { insertItem } from '../inputs/insertItem';
import { removeItem } from '../inputs/removeItem';
import { compileForm } from './fixtures/createEngineState';
import { findOccurrence } from './fixtures/findOccurrence';

it('gives a new row the places of a removed one, so the occurrence table stops growing', () => {
  const { graph } = compileForm({
    type: 'object',
    properties: {
      rows: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            a: { type: 'number' },
            d: { type: 'number', controls: { derived: '../a' } },
          },
        },
      },
    },
  });
  const state = createState(graph, { rows: [{ a: 1 }] }, {});
  const rows = findOccurrence(state, '/rows')!;
  const turnOver = (times: number) => {
    for (let count = 0; count < times; count++) {
      insertItem(state, rows, 0, { a: 2 });
      removeItem(state, rows, 0);
    }
  };
  turnOver(2);
  const size = state.kind.length;
  turnOver(50);
  expect(state.kind.length).toBe(size);
});

it('ends the rows a removed row holds of its own kind', () => {
  const node = {
    type: ['object', 'null'],
    properties: { v: { type: 'number' }, next: { $ref: '#/$defs/node' } },
  };
  const { graph } = compileForm({
    type: 'object',
    properties: { rows: { type: 'array', items: { $ref: '#/$defs/node' } } },
    $defs: { node },
  } as Parameters<typeof compileForm>[0]);
  const state = createState(graph, { rows: [] }, {});
  const rows = findOccurrence(state, '/rows')!;
  const { liveCount } = state;
  const deep = { v: 1, next: { v: 2, next: { v: 3, next: null } } };
  const turnOver = (times: number) => {
    for (let count = 0; count < times; count++) {
      insertItem(state, rows, 0, deep);
      removeItem(state, rows, 0);
    }
  };
  turnOver(2);
  const size = state.kind.length;
  turnOver(50);
  expect(state.kind.length).toBe(size);
  expect(state.liveCount).toBe(liveCount);
  expect(state.live.filter(Boolean)).toHaveLength(liveCount);
});
