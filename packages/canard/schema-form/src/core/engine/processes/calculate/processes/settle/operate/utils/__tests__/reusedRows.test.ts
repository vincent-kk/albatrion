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
