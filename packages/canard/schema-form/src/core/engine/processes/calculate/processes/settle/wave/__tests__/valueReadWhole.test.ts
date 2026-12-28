import { describe, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { SetValueOption } from '@/schema-form/core/surface';

import { compileForm } from '../../operate/utils/__tests__/fixtures/createEngineState';
import {
  mount,
  NUMBER,
  run,
} from '../../operate/utils/__tests__/fixtures/drawnInputs';

type Form = ReturnType<typeof mount>;
type Schema = Parameters<typeof compileForm>[0];

/** A value an object field reads whole. */
const DATE = new Date(0);
const KIND = {
  'an object': 'object',
  'an object or null': ['object', 'null'],
} as const;

/** List what a form shows, by address: an object for a field with children, the value for any other. */
const readOutputs = ({ readings }: Form): Record<string, unknown> =>
  Object.fromEntries(
    [...readings.values()].map(({ segments, output }) => [
      '/' + segments.join('/'),
      output,
    ]),
  );
const write = (
  form: Form,
  path: string,
  value: unknown,
  mode: 'replace' | 'merge' = 'replace',
) =>
  run(form, {
    kind: 'write',
    origin: 'call',
    mode,
    target: {
      segments: path
        .split('/')
        .filter(Boolean)
        .map((step) => (/^\d+$/.test(step) ? Number(step) : step)),
    },
    value,
  });

describe.each(Object.entries(KIND))('%s that holds a Date', (_, type) => {
  const open = (properties: object, value: unknown): Form =>
    mount(
      compileForm({ type: 'object', properties } as Schema),
      value as object,
    );

  it.each([
    ['no condition', {}],
    ['a condition on another field', { controls: { active: '../on === 1' } }],
  ])('shows no field below it in a form with %s', (_name, other) => {
    const form = open(
      {
        on: NUMBER,
        other: { ...NUMBER, ...other },
        o: { type, properties: { x: { ...NUMBER, default: 9 } } },
      },
      { on: 1, o: DATE },
    );
    expect(readOutputs(form)).not.toHaveProperty(['/o/x']);
    write(form, '/on', 2);
    const shown = readOutputs(form);
    expect(shown).not.toHaveProperty(['/o/x']);
    expect(shown['/o']).toBe(DATE);
  });

  it.each([
    ['nothing', NUMBER, undefined],
    ['its default', { ...NUMBER, default: 9 }, 9],
  ])(
    'ends the fields it replaces, and a new object shows new ones with %s',
    (_name, x, expected) => {
      const form = open({ o: { type, properties: { x } } }, { o: { x: 4 } });
      const before = [...form.readings].find(
        ([, { segments }]) => segments.length === 2,
      )![0];

      const replaced = write(form, '/o', DATE);
      expect(replaced).toMatchObject({
        departures: [{ ref: before, original: 4 }],
        arrivals: [],
      });
      const kept = [...form.readings.values()].find(
        ({ segments }) => segments.length === 1,
      )!;
      expect([kept.source, kept.value, kept.output, kept.childRefs]).toEqual([
        DATE,
        DATE,
        DATE,
        [],
      ]);
      expect(kept.source).toBe(DATE);

      const opened = write(form, '/o', {});
      expect(opened).toMatchObject({ departures: [] });
      expect(opened).toHaveProperty('arrivals.length', 1);
      expect(form.readings.has(before)).toBe(false);
      expect(readOutputs(form)['/o/x']).toBe(expected);
    },
  );

  it('takes a merge as a new object', () => {
    const form = open(
      { o: { type, properties: { x: NUMBER, y: NUMBER } } },
      { o: DATE },
    );
    write(form, '', { o: { x: 1 } }, 'merge');
    expect(readOutputs(form)['/']).toEqual({ o: { x: 1 } });
  });

  it.each([
    ['a value', 5, { x: 5 }],
    ['undefined', undefined, undefined],
  ])(
    'is kept by the input that brought it when a handler writes %s below it, and replaced in a later one',
    (_name, given, expected) => {
      const inject = () => ({ '/o/x': given });
      const form = open(
        {
          n: { ...NUMBER, controls: { inject } },
          o: { type, properties: { x: NUMBER } },
        },
        { n: 1, o: DATE },
      );
      expect(readOutputs(form)['/']).toEqual({ n: 1, o: DATE });
      expect(readOutputs(form)['/o']).toBe(DATE);
      write(form, '/n', 2);
      expect(readOutputs(form)['/']).toEqual(
        expected ? { n: 2, o: expected } : { n: 2 },
      );
    },
  );

  const object = { type, properties: { x: NUMBER, l: { type: 'array', items: NUMBER } } };
  const list = (items: object) => ({ type: 'array', items });
  const record = (properties: object) => ({ type: 'object', properties });
  /** The form around the object, its address, and the value of the form with one there. */
  const PLACES: Record<string, [properties: object, path: string, hold: (held: unknown) => object]> = {
    'a field': [{ o: object }, '/o', (o) => ({ o })],
    'a field of an object': [{ b: record({ o: object }) }, '/b/o', (o) => ({ b: { o } })],
    'a row': [{ r: list(object) }, '/r/0', (row) => ({ r: [row, { x: 1 }] })],
    'a row of a row': [{ r: list(list(object)) }, '/r/0/1', (row) => ({ r: [[{ x: 1 }, row]] })],
    'a field of a row': [{ r: list(record({ o: object })) }, '/r/0/o', (o) => ({ r: [{ o }] })],
    'a tuple place': [
      { r: { type: 'array', prefixItems: [object], items: NUMBER } },
      '/r/0',
      (row) => ({ r: [row, 3] }),
    ],
  };
  it.each(Object.entries(PLACES))(
    'ends the fields below it whichever container brings it: %s',
    (_name, [properties, path, hold]) => {
      const steps = path.split('/').slice(1);
      const readAt = (value: unknown, depth: number) =>
        steps.slice(0, depth).reduce<unknown>((at, key) => (at as Record<string, unknown>)[key], value);
      /** Write the value at one of the containers around the address, or at the address. */
      const bring = (held: unknown, given: unknown, depth: number, mode: 'replace' | 'merge') => {
        const form = open(properties, hold(held));
        const paths = new Map([...form.readings].map(([ref, { segments }]) => [ref, '/' + segments.join('/')]));
        const address = depth === 0 ? '' : '/' + steps.slice(0, depth).join('/');
        const outcome = write(form, address, readAt(hold(given), depth), mode);
        if (outcome.kind !== 'settled') throw new Error(outcome.kind);
        const shown = readOutputs(form);
        const ended = outcome.departures.map(({ ref }) => paths.get(ref));
        write(form, path + '/x', 7);
        return { shown, ended, written: readOutputs(form) };
      };
      const HELD = { x: 4, l: [5] };
      const direct = bring(HELD, DATE, steps.length, 'replace');
      expect(direct.ended).toEqual([path + '/x', path + '/l', path + '/l/0']);
      expect(direct.shown).not.toHaveProperty([path + '/x']);
      expect(direct.shown[path]).toBe(DATE);
      // There is no field to write to.
      expect(direct.written[path]).toBe(DATE);
      for (let depth = 0; depth < steps.length; depth++)
        for (const mode of ['replace', 'merge'] as const)
          expect([depth, mode, bring(HELD, DATE, depth, mode)]).toEqual([depth, mode, direct]);
      const opened = bring(DATE, HELD, steps.length, 'replace');
      for (let depth = 0; depth < steps.length; depth++)
        expect([depth, bring(DATE, HELD, depth, 'replace')]).toEqual([depth, opened]);
    },
  );

  it('takes a row for a list below it, by address', () => {
    const form = open(
      { o: { type, properties: { l: { type: 'array', items: NUMBER } } } },
      { o: DATE },
    );
    const pushed = run(form, {
      kind: 'array',
      target: { segments: ['o', 'l'] },
      verb: { kind: 'push', value: 5 },
    });
    expect(pushed).toMatchObject({ kind: 'settled', verbResult: { value: 1 } });
    expect(readOutputs(form)['/']).toEqual({ o: { l: [5] } });
  });
});

it('asks no formula and no handler again for a Date that an input writes once more', () => {
  const note = vi.fn(() => 1);
  const inject = vi.fn(() => undefined);
  const number = { type: 'number' };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        date: { type: 'object', controls: { inject } },
        beside: number,
        noted: { ...number, controls: { derived: '@.note(/date)' } },
      },
    },
    defaultValue: { date: DATE, beside: 1 },
    context: { note },
  } as unknown as Parameters<typeof nodeFromJSONSchema>[0]);
  note.mockClear();
  inject.mockClear();
  root.setValue({ date: DATE, beside: 2 }, SetValueOption.Merge);
  expect(root.outputValue).toEqual({ date: DATE, beside: 2, noted: 1 });
  expect(note).not.toHaveBeenCalled();
  expect(inject).not.toHaveBeenCalled();
  root.setValue({ date: new Date(1) }, SetValueOption.Merge);
  expect(note).toHaveBeenCalledTimes(1);
  expect(inject).toHaveBeenCalledTimes(1);
});

/** Neither value keeps a copy the engine could compare, and one is no key of the output while the other is. */
it('lets a condition see that a list which was null shows nothing once its type is a list alone', () => {
  const number = { type: 'number' };
  const list = { type: ['array', 'null'], items: number };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        m: number,
        list,
        y: { ...number, default: 5, controls: { active: '/list === undefined' } },
      },
      allOf: [
        {
          controls: { active: './m === 0' },
          properties: { list: { type: 'array' } },
        },
      ],
    },
    defaultValue: { m: 0, list: null },
  } as unknown as Parameters<typeof nodeFromJSONSchema>[0]);
  expect(root.outputValue).toEqual({ m: 0, y: 5 });
});
