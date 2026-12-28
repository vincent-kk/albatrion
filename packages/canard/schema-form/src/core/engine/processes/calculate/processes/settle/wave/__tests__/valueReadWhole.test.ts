import { describe, expect, it } from 'vitest';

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
    target: { segments: path.split('/').filter(Boolean) },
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
