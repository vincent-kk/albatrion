import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import {
  observeEngineOperations,
  readEngineState,
} from '../../../../__tests__/fixtures/engineObservers';
import type { Calculator } from '../../../../structures/contract/types/calculator';
import { retireItem } from '../../utils/instances/retireItem';
import { takeEach } from '../utils/entry/takeEach';

/** A row that ended is handled by no list any more: handled again, it would give its number back a second time. */
it('takes an ended row and what lies in it out of the lists that wait for a layout', () => {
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
  const { rows, loaded } = state.work;
  for (const waiting of [rows, loaded])
    for (const id of [0, row, inner, state.items[inner]![0]!]) waiting.add(id);
  retireItem(state, row);
  expect([[...rows], [...loaded]]).toEqual([[0], [0]]);
});

it('gives out no entry that left the set while an earlier one was handled', () => {
  const entries = new Set([1, 2, 3, 5]);
  const taken: number[] = [];
  for (const id of takeEach(entries, (entry) => entry !== 5)) {
    taken.push(id);
    entries.delete(id + 1);
  }
  expect(taken).toEqual([1, 3]);
  expect([...entries]).toEqual([5]);
});
