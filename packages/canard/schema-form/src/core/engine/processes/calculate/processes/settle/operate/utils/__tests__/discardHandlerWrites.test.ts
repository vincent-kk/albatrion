import { isDeepStrictEqual } from 'node:util';
import { expect, it } from 'vitest';

import {
  captureForm,
  listFormDifferences,
} from '../../../../../__tests__/fixtures/captureForm';
import type { OperationInput } from '../../../../../structures/contract/types/calculator';
import { compileForm } from './fixtures/createEngineState';
import { NUMBER, mount, run } from './fixtures/drawnInputs';

const setGo = (value: number): OperationInput => ({
  kind: 'write',
  target: { segments: ['go'] },
  mode: 'replace',
  origin: 'call',
  value,
});
const NAMED = { '/t': 5, '/box/t': 5, '/box/k/u': 5, '/rows/0/t': 5 };
const EMPTY = { '/none/t': 5, '/none/k/u': 5 };
const MET = {
  '/box': { a: 4, k: { v: 1 } },
  '/box/k/v': 5,
  '/rows': [{ a: 2 }, { t: {} }],
  '/rows/1/t/u': 6,
  '/rows/9/t': 7,
  '/none': undefined,
  '/none/a': 8,
};
const LISTS = { '/list': [7, { v: 8 }, 9], '/list/1/t': 5, '/list/0': 6 };

/** `go` at 1 writes; at 2 it also starts a count that never ends, so the whole input is given up after the writes. */
it.each<[string, Record<string, unknown>]>([
  ['names no declaration gives', NAMED],
  ['such names cleared', { '/k': undefined, '/box/k': undefined }],
  ['such a name in an object without a value', EMPTY],
  ['a list without items and its rows', LISTS],
  ['a number that becomes an object', { '/box/a/t': 5 }],
  ['fields, keys and rows that meet', { ...MET }],
  ['a position no list has', { '/rows/9/a': 5, '/k/3': 5, '/none/l/0': 5 }],
])(
  'an input given up after a handler wrote %s leaves nothing, and the next one starts from there',
  (_, writes) => {
    const box = { type: 'object', properties: { a: NUMBER } };
    const compiled = compileForm({
      type: 'object',
      properties: {
        go: {
          ...NUMBER,
          controls: {
            inject: (value: unknown) =>
              value === 1
                ? writes
                : value === 2
                  ? { ...writes, '/count': 1 }
                  : undefined,
          },
        },
        count: {
          ...NUMBER,
          controls: {
            inject: (value: unknown) =>
              typeof value === 'number' ? { '': value + 1 } : undefined,
          },
        },
        box,
        none: box,
        rows: { type: 'array', items: box },
        list: { type: 'array' },
      },
    } as Parameters<typeof compileForm>[0]);
    const load = {
      box: { a: 1, k: { w: 2 } },
      rows: [{ a: 1 }],
      list: [1, { u: 2 }],
      k: [1],
    };
    const tested = mount(compiled, load);
    const untouched = mount(compiled, load);
    const before = captureForm(tested);

    const outcome = run(tested, setGo(2));
    if (outcome.kind !== 'settled') throw new Error('expected a settlement');
    expect(outcome.reports.at(-1)?.kind).toBe('budget');
    expect(listFormDifferences(tested, before, isDeepStrictEqual)).toEqual([]);

    // The comparison above does not see every record, so the next input of an untouched form is the second judge.
    for (const value of [1, 3, 1]) {
      expect(run(tested, setGo(value))).toEqual(run(untouched, setGo(value)));
      expect(tested.readings).toEqual(untouched.readings);
    }
  },
);
