import { isDeepStrictEqual } from 'node:util';
import { expect, it, vi } from 'vitest';

import {
  captureForm,
  listFormDifferences,
} from '../../../../../__tests__/fixtures/captureForm';
import type { State } from '../../../../../structures/state/types/state';
import type * as creations from '../../../utils/instances/createItem';
import type * as rollbacks from '../../../utils/journal/rollback';
import { operate } from '../operate';
import { compileForm, createEngineState } from './fixtures/createEngineState';

/** The journal at the last rollback: the saved entries as `column at`, and how many records call a function. */
const journal = vi.hoisted(() => ({ saved: [] as string[], calls: 0 }));
vi.mock('../../../utils/journal/rollback', async (load) => {
  const actual = await load<typeof rollbacks>();
  return {
    rollback: (state: State, length: number) => {
      journal.saved = state.journalColumn.flatMap((column, index) =>
        column ? [column + ' ' + state.journalAt[index]] : [],
      );
      journal.calls = state.journalUndo.length;
      actual.rollback(state, length);
    },
  };
});

/** The records that call a function, one entry for each row made. */
const made = vi.hoisted(() => [] as number[]);
vi.mock('../../../utils/instances/createItem', async (load) => {
  const { createItem } = await load<typeof creations>();
  return {
    createItem: (...call: Parameters<typeof createItem>) => {
      const [{ journalUndo }] = call;
      const before = journalUndo.length;
      const row = createItem(...call);
      made.push(journalUndo.length - before);
      return row;
    },
  };
});

const number = { type: 'number' };
const SERVICES = { context: undefined, initialData: undefined };

/**
 * Each case names the rows the input makes. The handler runs in every second wave and leaves the second row out in every
 * fourth of its runs, so the row is made again in every eighth wave: 127 times in 1,024 waves and once in the waves that
 * a form may go on after them.
 */
it.each([
  [
    'formulas that raise each other',
    0,
    {
      type: 'object',
      properties: {
        on: number,
        a: { ...number, controls: { derived: '../on * (../b + 1)' } },
        b: { ...number, controls: { derived: '../on * (../a + 1)' } },
        c: {
          type: 'object',
          controls: { active: '../a % 2 === 0' },
          properties: { d: { ...number, default: 4 } },
        },
        total: {
          type: 'object',
          properties: {
            x: { ...number, controls: { derived: '../../a' } },
          },
        },
        reader: { ...number, controls: { derived: '../total.x' } },
      },
    },
  ],
  [
    'handlers that rewrite a list',
    128,
    {
      type: 'object',
      properties: {
        on: number,
        a: {
          ...number,
          controls: {
            derived: '../on * (../b + 1)',
            inject: (value: number) => ({
              '../b': value,
              '../rows': value % 4 ? [{ k: value }, { k: 1 }] : [{ k: value }],
            }),
          },
        },
        b: number,
        rows: {
          type: 'array',
          items: { type: 'object', properties: { k: number } },
        },
      },
    },
  ],
])(
  'undoes an input of more waves than an input may take, and saves every place once: %s',
  (_, rows, schema) => {
    const form = createEngineState(compileForm(schema));
    operate(form, SERVICES, {
      kind: 'load',
      scope: 'mount',
      value: { on: 0, a: 0, b: 0, rows: [{ k: 0 }, { k: 0 }] },
    });
    const before = captureForm(form);
    made.length = 0;
    const outcome = operate(form, SERVICES, {
      kind: 'write',
      target: { segments: ['on'] },
      mode: 'replace',
      origin: 'call',
      value: 1,
    });
    expect(outcome).toMatchObject({
      boundary: 'none',
      reports: [{ kind: 'budget', cause: 'waveLimit' }],
    });
    expect(listFormDifferences(form, before, isDeepStrictEqual)).toEqual([]);
    expect(new Set(journal.saved).size).toBe(journal.saved.length);
    // A row has two sources, its own and that of its field, and one record undoes each.
    expect(made).toEqual(Array.from({ length: rows }, () => 2));
    // Nothing else grows with the waves.
    expect(journal.calls - 2 * made.length).toBeLessThan(20);
  },
);
