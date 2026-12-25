import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it, vi } from 'vitest';

import type { OperationInput } from '../../../../../structures/contract/types/calculator';
import type * as journal from '../../../utils/journal/journalWrite';
import type * as touches from '../../../utils/touches/pushCallerTouches';
import { captureForm, listFormDifferences } from './fixtures/captureForm';
import { compileForm } from './fixtures/createEngineState';
import {
  FORMS,
  LOADS,
  NUMBER,
  createRandom,
  drawInput,
  mount,
  run,
} from './fixtures/drawnInputs';

/**
 * Journaled writes left until one throws. Every step of an input journals, so any of them can be the one that fails.
 * `isWalkFailing` stops the walk over the value a merge received, which fails by itself only at some depths.
 */
const failure = vi.hoisted(() => ({ in: Infinity, isWalkFailing: false }));
vi.mock('../../../utils/touches/pushCallerTouches', async (load) => {
  const actual = await load<typeof touches>();
  return {
    pushCallerTouches: (
      ...args: Parameters<typeof actual.pushCallerTouches>
    ) => {
      if (failure.isWalkFailing && args[3]) throw new Error('stopped');
      actual.pushCallerTouches(...args);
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
    failure.isWalkFailing = true;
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
      failure.isWalkFailing = false;
    }
    expect(listFormDifferences(form, before, isDeepStrictEqual)).toStrictEqual(
      [],
    );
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
