import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it, vi } from 'vitest';

import type { OperationInput } from '../../../../../structures/contract/types/calculator';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type * as extras from '../../../../../structures/state/utils/readings/isExtraKey';
import type * as outcomes from '../../../collect/utils/collectOutcome/composeSettledOutcome';
import type * as calls from '../../../utils/journal/journalCall';
import type * as journal from '../../../utils/journal/journalWrite';
import type * as touches from '../../../utils/touches/pushCallerTouches';
import { operate } from '../operate';
import { captureForm, listFormDifferences } from '../../../../../__tests__/fixtures/captureForm';
import { compileForm, createEngineState } from './fixtures/createEngineState';
import {
  FORMS,
  LOADS,
  NUMBER,
  SERVICES,
  createRandom,
  drawInput,
  mount,
  run,
} from './fixtures/drawnInputs';

/**
 * Journal records left until one throws. Every step of an input journals, so any of them can be the one that fails.
 * `stopsAt` names one other step that throws: the walk over the value a merge received, which fails by itself only at
 * some depths, the listing of the keys an object owns, or the last step of the first load.
 */
const failure = vi.hoisted(() => ({
  in: Infinity,
  stopsAt: undefined as 'walk' | 'extras' | 'outcome' | undefined,
}));
vi.mock('../../../utils/touches/pushCallerTouches', async (load) => {
  const actual = await load<typeof touches>();
  return {
    pushCallerTouches: (
      ...args: Parameters<typeof actual.pushCallerTouches>
    ) => {
      if (failure.stopsAt === 'walk' && args[3]) throw new Error('stopped');
      actual.pushCallerTouches(...args);
    },
  };
});
vi.mock(
  '../../../../../structures/state/utils/readings/isExtraKey',
  async (load) => {
    const actual = await load<typeof extras>();
    return {
      isExtraKey: (...args: Parameters<typeof actual.isExtraKey>) => {
        if (failure.stopsAt === 'extras') throw new Error('stopped');
        return actual.isExtraKey(...args);
      },
    };
  },
);
vi.mock(
  '../../../collect/utils/collectOutcome/composeSettledOutcome',
  async (load) => {
    const actual = await load<typeof outcomes>();
    return {
      composeSettledOutcome: (
        ...args: Parameters<typeof actual.composeSettledOutcome>
      ) => {
        if (failure.stopsAt === 'outcome') throw new Error('stopped');
        return actual.composeSettledOutcome(...args);
      },
    };
  },
);
vi.mock('../../../utils/journal/journalCall', async (load) => {
  const actual = await load<typeof calls>();
  return {
    journalCall: (...args: Parameters<typeof actual.journalCall>) => {
      if (failure.in-- === 0) throw new Error('stopped');
      actual.journalCall(...args);
    },
  };
});
vi.mock('../../../utils/journal/journalWrite', async (load) => {
  const actual = await load<typeof journal>();
  return {
    journalWrite: (...args: Parameters<typeof actual.journalWrite>) => {
      if (failure.in-- === 0) throw new Error('stopped');
      actual.journalWrite(...args);
    },
  };
});

/** The object of a declaration that contains itself and ends with null. */
const NODE = {
  type: ['object', 'null'],
  properties: { v: { type: 'number' }, next: { $ref: '#/$defs/node' } },
};
/** Forms with an input that comes before the stopped one, which writes `on`. */
const HISTORIES: Record<
  string,
  readonly [schema: object, load: unknown, earlier: readonly OperationInput[]]
> = {
  'a row that left its place for another template': [
    {
      type: 'object',
      properties: {
        on: NUMBER,
        l: {
          type: 'array',
          prefixItems: [
            {
              type: 'object',
              properties: {
                k: NUMBER,
                o: { type: 'object', properties: { p: NUMBER } },
              },
            },
          ],
        },
      },
      allOf: [
        {
          controls: { active: './on === 1' },
          properties: {
            l: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  o: { type: 'object', properties: { q: NUMBER } },
                },
              },
            },
          },
        },
      ],
    },
    { on: 0, l: [{ o: { p: 5, z: 1 }, k: 2 }] },
    [
      {
        kind: 'array',
        target: { segments: ['l'] },
        verb: { kind: 'insert', index: 0, value: {} },
      },
    ],
  ],
  'a removed row of its own kind': [
    {
      type: 'object',
      properties: {
        on: NUMBER,
        kept: { $ref: '#/$defs/node' },
        rows: { type: 'array', items: { $ref: '#/$defs/node' } },
      },
      $defs: { node: NODE },
    },
    { kept: null, rows: [{ v: 1, next: { v: 2, next: null } }, null] },
    [
      {
        kind: 'array',
        target: { segments: ['rows'] },
        verb: { kind: 'remove', index: 0 },
      },
    ],
  ],
};

describe('an input stopped by an unexpected error', () => {
  it.each(Object.entries(FORMS))(
    'leaves a form with %s as it was',
    (_, schema) => {
      const compiled = compileForm(schema);
      let stopped = 0;
      for (const [seed, load] of LOADS.entries()) {
        const random = createRandom(seed + 11);
        const form = mount(compiled, load);
        for (let step = 0; step < 150; step++) {
          const input = drawInput(form, random);
          const before = captureForm(form);
          failure.in = Math.floor(random() * 60);
          try {
            run(form, input);
          } catch (error) {
            expect(error).toEqual(new Error('stopped'));
            stopped++;
            expect(
              listFormDifferences(form, before, isDeepStrictEqual),
              'step ' + step + ' ' + JSON.stringify(input),
            ).toStrictEqual([]);
          } finally {
            failure.in = Infinity;
          }
          run(form, drawInput(form, random));
        }
      }
      expect(stopped).toBeGreaterThan(20);
    },
    60_000,
  );

  it('leaves the form as it was when the value of a merge cannot be walked', () => {
    const form = mount(
      compileForm({ type: 'object', properties: { a: NUMBER, b: NUMBER } }),
      { a: 1, b: 2 },
    );
    const before = captureForm(form);
    failure.stopsAt = 'walk';
    try {
      expect(() =>
        run(form, {
          kind: 'write',
          target: { segments: [] },
          mode: 'merge',
          origin: 'call',
          value: { a: 2, m: 1 },
        }),
      ).toThrow('stopped');
    } finally {
      failure.stopsAt = undefined;
    }
    expect(listFormDifferences(form, before, isDeepStrictEqual)).toStrictEqual(
      [],
    );
  });

  it('shows the undeclared keys of an object whose listing it stopped', () => {
    const record = { type: 'object', properties: { a: NUMBER } };
    const form = mount(
      compileForm({
        type: 'object',
        properties: { on: NUMBER, o: record },
        allOf: [
          {
            controls: { active: '/on === 2' },
            properties: { o: { type: 'string' } },
          },
        ],
      } as Parameters<typeof compileForm>[0]),
      { on: 2, o: { a: 1, z: 2 } },
    );
    const show: OperationInput = {
      kind: 'write',
      target: { segments: ['on'] },
      mode: 'replace',
      origin: 'call',
      value: 1,
    };
    failure.stopsAt = 'extras';
    try {
      expect(() => run(form, show)).toThrow('stopped');
    } finally {
      failure.stopsAt = undefined;
    }
    run(form, show);
    expect(form.readings.get(0)?.output).toStrictEqual({
      on: 1,
      o: { a: 1, z: 2 },
    });
  });

  it('keeps no hidden value of a first load it stopped', () => {
    const compiled = compileForm({
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              on: NUMBER,
              v: { ...NUMBER, controls: { active: '../on === 1' } },
            },
          },
        },
      },
    });
    const open = (form: EngineState, ...values: readonly number[]) =>
      operate(form, SERVICES, {
        kind: 'load',
        scope: 'mount',
        value: { rows: values.map((v) => ({ on: 0, v })) },
      });
    const [tested, untouched] = [compiled, compiled].map(createEngineState);
    failure.stopsAt = 'outcome';
    try {
      expect(() => open(tested, 1, 2)).toThrow('stopped');
    } finally {
      failure.stopsAt = undefined;
    }
    expect(open(tested, 3)).toStrictEqual(open(untouched, 3));
    expect(tested.inactive!.entriesByPath.size).toBe(1);
    expect(tested.inactive).toStrictEqual(untouched.inactive);
  });

  it.each(Object.entries(HISTORIES))(
    'leaves a form with %s as it was, wherever it stops',
    (_, [schema, load, earlier]) => {
      const compiled = compileForm(schema as Parameters<typeof compileForm>[0]);
      const node = { v: 3, next: { v: 4, next: null } };
      const value = { on: 1, ...('$defs' in schema && { kept: node }) };
      for (let at = 0, isStopped = true; isStopped; at++) {
        const form = mount(compiled, load);
        for (const input of earlier) run(form, input);
        const before = captureForm(form);
        failure.in = at;
        try {
          run(form, {
            kind: 'write',
            target: { segments: [] },
            mode: 'merge',
            origin: 'call',
            value,
          });
          isStopped = false;
        } catch {
          expect(
            listFormDifferences(form, before, isDeepStrictEqual),
            'write ' + at,
          ).toStrictEqual([]);
        } finally {
          failure.in = Infinity;
        }
      }
    },
  );
});
