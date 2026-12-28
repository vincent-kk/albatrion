import { expect, it, vi } from 'vitest';

import type * as positions from '../../../../../structures/state/utils/address/readChildPosition';
import { compileForm } from '../../../operate/utils/__tests__/fixtures/createEngineState';
import {
  mount,
  NUMBER,
  run,
} from '../../../operate/utils/__tests__/fixtures/drawnInputs';

/** How often the place of a field among its siblings was read. */
const calls = vi.hoisted(() => ({ position: 0 }));
vi.mock(
  '../../../../../structures/state/utils/address/readChildPosition',
  async (load) => {
    const { readChildPosition } = await load<typeof positions>();
    return {
      readChildPosition: (...call: Parameters<typeof readChildPosition>) => {
        calls.position++;
        return readChildPosition(...call);
      },
    };
  },
);

type Schema = Parameters<typeof compileForm>[0];
const set = (segments: (string | number)[], value: unknown) =>
  ({
    kind: 'write',
    origin: 'call',
    mode: 'replace',
    target: { segments },
    value,
  }) as const;
/** Mount a form, give it one input and count the places read meanwhile. */
const countPlaces = (
  schema: object,
  initial: object,
  input: ReturnType<typeof set>,
): number => {
  const form = mount(compileForm(schema as Schema), initial);
  calls.position = 0;
  expect(run(form, input)).toMatchObject({ kind: 'settled' });
  return calls.position;
};

it('reads a fixed number of places for each level that closes', () => {
  const node = {
    type: 'object',
    properties: {
      v: NUMBER,
      next: { $ref: '#/$defs/node', controls: { active: '../v === 1' } },
    },
  };
  const nest = (levels: number): object =>
    levels === 0 ? { v: 1 } : { v: 1, next: nest(levels - 1) };
  const [few, some, many] = [8, 16, 32].map((levels) =>
    countPlaces(
      {
        type: 'object',
        properties: { c: { $ref: '#/$defs/node' } },
        $defs: { node },
      },
      { c: nest(levels) },
      set(['c', 'v'], 0),
    ),
  );
  expect(many - some).toBe(2 * (some - few));
});

it.each([
  ['hides a field', { a: 0, b: 1 }, { a: 1, b: 1 }, 0],
  ['keeps its field hidden', { a: 0, b: 1 }, { a: 0, b: 1 }, 2],
])(
  'reads no place of the rows beside one that %s',
  (_, row, target, value) => {
    const [few, many] = [16, 64].map((count) => {
      const rows = Array.from({ length: count }, () => row);
      rows[3] = target;
      return countPlaces(
        {
          type: 'object',
          properties: {
            rows: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  a: NUMBER,
                  b: { ...NUMBER, controls: { active: '../a === 1' } },
                },
              },
            },
          },
        },
        { rows },
        set(['rows', 3, 'a'], value),
      );
    });
    // A place among the kept ones is looked up by halves.
    expect(many).toBeLessThanOrEqual(few + 8);
  },
);
