import { expect, it } from 'vitest';

import { collectSource } from '../../../../../structures/state/utils/readings/collectSource';
import { compileForm } from './fixtures/createEngineState';
import { NUMBER, mount } from './fixtures/drawnInputs';

const listOf = (on: number, items: object) => ({
  controls: { active: './on === ' + on },
  properties: { c: { type: 'array', items } },
});
const numbers = listOf(1, NUMBER);
const objects = listOf(2, { type: 'object', properties: { p: NUMBER } });

// Two declarations of a list share its rows. The one that applies says what a row holds, wherever it is written.
it.each([
  ['last', [numbers, objects]],
  ['first', [objects, numbers]],
])(
  'collects the fields of a row from the declaration that applies, written %s',
  (_, allOf) => {
    const value = { on: 2, c: [{ p: 5, q: 3 }, { p: 6 }] };
    const form = mount(
      compileForm({
        type: 'object',
        properties: { on: NUMBER },
        allOf,
      } as Parameters<typeof compileForm>[0]),
      value,
    );
    const state = form.state!;
    expect(collectSource(state, 0)).toEqual(value);
    const lists = [...form.readings.values()].filter(
      ({ segments }) => segments[0] === 'c' && segments.length === 1,
    );
    expect(lists.map(({ source }) => source)).toEqual([value.c]);
  },
);
