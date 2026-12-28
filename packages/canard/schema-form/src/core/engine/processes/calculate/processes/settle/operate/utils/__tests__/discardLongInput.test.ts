import { isDeepStrictEqual } from 'node:util';
import { expect, it, vi } from 'vitest';

import type { State } from '../../../../../structures/state/types/state';
import type * as rollbacks from '../../../utils/journal/rollback';
import { operate } from '../operate';
import { captureForm, listFormDifferences } from '../../../../../__tests__/fixtures/captureForm';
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

const number = { type: 'number' };
const SERVICES = { context: undefined, initialData: undefined };

/** Each case names the rows the input makes. The handler gives the second row back in every fourth wave, 256 times in 1,024. */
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
    256,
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
  (_, made, schema) => {
    const form = createEngineState(compileForm(schema));
    operate(form, SERVICES, {
      kind: 'load',
      scope: 'mount',
      value: { on: 0, a: 0, b: 0, rows: [{ k: 0 }, { k: 0 }] },
    });
    const before = captureForm(form);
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
    // One record undoes each row that was made; nothing else grows with the waves.
    expect(journal.calls - made).toBeLessThan(20);
    expect(journal.calls).toBeGreaterThanOrEqual(made);
  },
);
