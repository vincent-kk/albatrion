import { describe, expect, it } from 'vitest';

import { listRebuildDifferences } from '../../../../__tests__/readings/fixtures/rebuiltForm/listRebuildDifferences';
import type { EngineState } from '../../../../structures/state/types/engineState';
import { compileForm } from '../../operate/utils/__tests__/fixtures/createEngineState';
import {
  mount,
  NUMBER,
  run,
} from '../../operate/utils/__tests__/fixtures/drawnInputs';

/**
 * An address that takes both an object and a list keeps nothing of the kind it had once it turns to the other one,
 * whichever container the write that turns it names.
 */
const list = (items: object, more: object = {}) => ({ type: 'array', items, ...more });
const record = (properties: object, more: object = {}) => ({ type: 'object', properties, ...more });
const MIXED = {
  type: ['object', 'array'],
  properties: { a: NUMBER, l: list(NUMBER), o: record({ b: NUMBER }) },
  items: NUMBER,
};
/** The properties around the address, the way to it, and the value of the form that holds one there. */
const PLACES: Record<string, [properties: object, steps: (string | number)[], hold: (value: unknown) => object]> = {
  'a field': [{ m: MIXED }, ['m'], (m) => ({ m })],
  'a row': [{ r: list(MIXED) }, ['r', 0], (row) => ({ r: [row] })],
  'a row of a row': [{ r: list(list(MIXED)) }, ['r', 0, 1], (row) => ({ r: [[{ a: 0 }, row]] })],
  'a field of a row': [{ r: list(record({ m: MIXED })) }, ['r', 0, 'm'], (m) => ({ r: [{ m }] })],
};
const HELD = { a: 1, l: [2, 3], o: { b: 4 } };

/** The sources the form holds at every occurrence below an address that is no field at the moment. */
function listKept({ state, readings, refOf, inactive }: EngineState, name: string): unknown[] {
  const kept: unknown[] = [];
  const { live, stored, template, local, parent, kind } = state!;
  for (let id = 0; id < kind.length; id++)
    if (!live[id] && parent[id] >= 0 && template[id].key[local[id]] === name && stored[id] !== undefined)
      kept.push(stored[id]);
  return [...kept, ...(inactive.owners.get(refOf[0])?.entries ?? []), ...(readings.size ? [] : ['nothing shows'])];
}

describe.each(Object.entries(PLACES))('%s that turns', (_, [properties, steps, hold]) => {
  const compiled = compileForm({
    type: 'object',
    // An address of two kinds opens beside a handler.
    properties: { go: { ...NUMBER, controls: { inject: () => undefined } }, ...properties },
  } as unknown as Parameters<typeof compileForm>[0]);
  const readAt = (value: unknown, depth: number) =>
    steps.slice(0, depth).reduce<unknown>((at, key) => (at as Record<string, unknown>)[key], value);
  const ways = Array.from({ length: steps.length + 1 }, (__, depth) => depth).flatMap((depth) =>
    (['replace', 'merge'] as const).map((mode) => [mode, depth] as const),
  );
  it.each(ways)('keeps nothing of the kind it had after a %s of the container %i steps down', (mode, depth) => {
    const form = mount(compiled, hold(HELD));
    const turn = (value: unknown) => {
      const outcome = run(form, {
        kind: 'write',
        origin: 'call',
        mode,
        target: { segments: steps.slice(0, depth) },
        value: readAt(hold(value), depth),
      });
      expect(outcome.kind).toBe('settled');
      expect(listRebuildDifferences(form)).toEqual([]);
    };
    turn([7, 8]);
    for (const name of ['a', 'l', 'o', 'b']) expect([name, listKept(form, name)]).toEqual([name, []]);
    turn({ a: 5 });
    const shown = [...form.readings.values()].map(({ segments }) => segments.join('/'));
    expect(shown.filter((path) => path.startsWith([...steps, 0].join('/')))).toEqual([]);
    expect(listKept(form, 'o')).toEqual([]);
    turn([9]);
    const [, last] = [...form.readings.values()].filter(({ segments }) => segments.join('/').startsWith(steps.join('/')));
    expect(last.output).toBe(9);
  });
});
