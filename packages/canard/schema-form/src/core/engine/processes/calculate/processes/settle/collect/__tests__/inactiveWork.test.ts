import { describe, expect, it, vi } from 'vitest';

import type { OperationInput } from '../../../../structures/contract/types/calculator';
import type { EngineState } from '../../../../structures/state/types/engineState';
import { compileForm } from '../../operate/utils/__tests__/fixtures/createEngineState';
import {
  mount,
  NUMBER,
  run,
} from '../../operate/utils/__tests__/fixtures/drawnInputs';
import type * as blocks from '../utils/inactive/updateOwnerEntries/readBlock';

/** How often the kept values of an address were read. */
const calls = vi.hoisted(() => ({ read: 0 }));
vi.mock('../utils/inactive/updateOwnerEntries/readBlock', async (load) => {
  const { readBlock } = await load<typeof blocks>();
  return {
    readBlock: (...call: Parameters<typeof readBlock>) => {
      calls.read++;
      return readBlock(...call);
    },
  };
});

const open = (schema: object, value: object): EngineState =>
  mount(
    compileForm({ type: 'object', ...schema } as Parameters<
      typeof compileForm
    >[0]),
    value,
  );
const write = (path: string, value: unknown): OperationInput => ({
  kind: 'write',
  origin: 'call',
  mode: 'replace',
  target: {
    segments: path
      .split('/')
      .filter(Boolean)
      .map((name) => (/^\d+$/.test(name) ? Number(name) : name)),
  },
  value,
});
const listKept = ({ inactive, refOf }: EngineState) =>
  inactive!.owners.get(refOf[0])?.entries.map(({ path, value }) => [path, value]) ??
  [];
const SHOWN = { ...NUMBER, controls: { active: '/on === 1' } };

describe('the kept values of fields that do not show', () => {
  it.each([
    ['a field that a condition hides', { on: 0, h: 4 }, [['/h', 4]]],
    ['an object that holds null', { on: 1, h: 4, p: null }, []],
    ['rows with a hidden field', { on: 0, rows: [{ v: 1, w: 2 }, { v: 3 }] }, [['/rows/0/w', 2]]],
  ])('are not read again by a write beside %s', (_, value, kept) => {
    const form = open(
      {
        properties: {
          k: NUMBER,
          on: NUMBER,
          h: SHOWN,
          p: { type: ['object', 'null'], properties: { x: NUMBER, y: NUMBER } },
          rows: {
            type: 'array',
            items: { type: 'object', properties: { v: NUMBER, w: SHOWN } },
          },
        },
      },
      value,
    );
    expect(listKept(form)).toEqual(kept);
    calls.read = 0;
    run(form, write('/k', 1));
    if ('rows' in value) run(form, write('/rows/1/v', 5));
    expect(calls.read).toBe(0);
    expect(listKept(form)).toEqual(kept);
  });

  it('stay listed for a row whose list has a value of its own there', () => {
    const inject = (value: unknown) =>
      value === 1 ? { '/rows/0/b': 7 } : value === 2 ? { '/rows/0': { b: 8 } } : undefined;
    const form = open(
      {
        properties: {
          on: NUMBER,
          go: { ...NUMBER, controls: { inject } },
          rows: { type: 'array' },
        },
        allOf: [
          {
            controls: { active: '/on === 1' },
            properties: {
              rows: { items: { type: 'object', properties: { a: NUMBER } } },
            },
          },
        ],
      },
      { on: 1, rows: [{ a: 1 }, { a: 3 }] },
    );
    run(form, write('/rows/0/a', 5));
    run(form, write('/on', 0));
    const kept = [
      ['/rows/0', { a: 5 }],
      ['/rows/1', { a: 3 }],
    ];
    expect(listKept(form)).toEqual(kept);
    for (const [step, row] of [[1, { b: 7 }], [2, { b: 8 }]] as const) {
      run(form, write('/go', step));
      expect(form.readings.get(0)!.output).toMatchObject({ rows: [row, undefined] });
      expect(listKept(form)).toEqual(kept);
    }
    run(form, write('/on', 1));
    expect(form.readings.get(0)!.output).toMatchObject({ rows: [{ a: 5 }, { a: 3 }] });
    expect(listKept(form)).toEqual([]);
  });
});
