import { describe, expect, it } from 'vitest';

import { listRebuildDifferences } from '../../../../../__tests__/readings/fixtures/rebuiltForm/listRebuildDifferences';
import type { ArrayVerb } from '../../../../../structures/contract/types/calculator';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import { compileForm } from './fixtures/createEngineState';
import { mount, NUMBER, run } from './fixtures/drawnInputs';

/** An address that takes an object and a list takes the verbs of a list whatever it shows (`array-verbs`). */
const list = (items: object) => ({ type: 'array', items });
const record = (properties: object) => ({ type: 'object', properties });
const MIXED = {
  type: ['object', 'array'],
  properties: { a: NUMBER, l: list(NUMBER) },
  items: NUMBER,
};
/** The properties around the address, the way to it, and the value of the form that holds one there. */
const PLACES: Record<
  string,
  [
    properties: object,
    steps: (string | number)[],
    hold: (value: unknown) => object,
  ]
> = {
  'a field': [{ m: MIXED }, ['m'], (m) => ({ m })],
  'a row': [{ r: list(MIXED) }, ['r', 1], (row) => ({ r: [[1], row] })],
  'a field of a row': [
    { r: list(record({ m: MIXED })) },
    ['r', 0, 'm'],
    (m) => ({ r: [{ m }] }),
  ],
  'a field of an object without a value': [
    { o: record({ m: MIXED }) },
    ['o', 'm'],
    (m) => (m === undefined ? {} : { o: { m } }),
  ],
};
const SHOWN: Record<string, unknown> = {
  'an object': { a: 1, l: [2], extra: 3 },
  nothing: undefined,
  'a number it cannot read': 7,
};
/** What every field shows and holds, by its address. */
const readForm = ({ readings }: EngineState) =>
  Object.fromEntries(
    [...readings.values()].map(({ segments, value, output, source }) => [
      '/' + segments.join('/'),
      { value, output, source },
    ]),
  );

describe.each(Object.entries(PLACES))('%s', (_, [properties, steps, hold]) => {
  const compiled = compileForm({
    type: 'object',
    // An address of two containers opens beside a handler.
    properties: {
      go: { ...NUMBER, controls: { inject: () => undefined } },
      ...properties,
    },
  } as Parameters<typeof compileForm>[0]);
  const target = { segments: steps };

  describe.each(Object.entries(SHOWN))('that shows %s', (__, shown) => {
    const edit = (verb: ArrayVerb) => {
      const form = mount(compiled, hold(shown));
      const outcome = run(form, { kind: 'array', target, verb });
      if (outcome.kind !== 'settled') throw new Error(outcome.kind);
      expect(listRebuildDifferences(form)).toEqual([]);
      return { form, result: outcome.verbResult };
    };
    it.each<ArrayVerb>([
      { kind: 'push', value: 5 },
      { kind: 'insert', index: 0, value: 5 },
    ])('is the list with the one row after $kind', (verb) => {
      const { form, result } = edit(verb);
      expect(result).toEqual({ value: 1 });
      const written = mount(compiled, hold(shown));
      const give = (each: EngineState, value: unknown) =>
        run(each, { kind: 'write', origin: 'call', mode: 'replace', target, value });
      give(written, [5]);
      expect(readForm(form)).toEqual(readForm(written));
      // Nothing of the object is left for a later input to show.
      for (const each of [form, written]) give(each, {});
      expect(readForm(form)).toEqual(readForm(written));
      expect(readForm(form)['/' + [...steps, 'a'].join('/')].source).toBe(undefined);
    });
    it.each<[verb: ArrayVerb, result: unknown]>([
      [{ kind: 'insert', index: 1, value: 5 }, { value: 0 }],
      [{ kind: 'update', index: 0, value: 5 }, undefined],
      [{ kind: 'remove', index: 0 }, undefined],
      [{ kind: 'pop' }, undefined],
      [{ kind: 'clear' }, undefined],
    ])('stays as it is after %j', (verb, answer) => {
      const { form, result } = edit(verb);
      expect(result).toEqual(answer);
      expect(readForm(form)).toEqual(readForm(mount(compiled, hold(shown))));
    });
  });
});
