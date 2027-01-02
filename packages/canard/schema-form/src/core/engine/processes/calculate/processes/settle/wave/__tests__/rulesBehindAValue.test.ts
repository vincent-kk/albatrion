import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';
import { active, number, object } from './fixtures/schemaPieces';

/** A number that writes what it is told when it becomes 1. */
const writer = (writes: object) => ({
  ...number,
  controls: { inject: (value: unknown) => (value === 1 ? writes : undefined) },
});
const form = (properties: object, allOf: readonly object[] = []) =>
  object(properties, { allOf }) as AuthoredSchema;
const show = (schema: AuthoredSchema, initial: object, ...inputs: Input[]) =>
  replayInputs(schema, initial, inputs).outputs.at(-1);

const rows = { properties: { p: { items: number } } };
/** The names of a field that is hidden until `b` is 1. */
const names = (x: object) => ({
  properties: { p: { properties: { x }, ...active('/b === 1') } },
});
const formula = { ...number, controls: { derived: '/c + 3' } };
/** Notes in `q` that its handler ran. */
const noting = { ...number, controls: { inject: () => ({ '/q': 1 }) } };

/** Every value is the answer of the Lean model; the table holds the origin `rules-behind-a-value`. */
describe('an address that shows nothing when a handler gives it a value and opens it', () => {
  it.each([
    ['the formula of a name, which makes an object of the value', formula, { p: { x: 4 } }],
    ['the handler of a name, and keeps the value', noting, { p: [5], q: 1 }],
  ])('shows its names first and runs %s', (_title, x, shown) => {
    const schema = form({ b: number, c: number, u: writer({ '/p': [5], '/b': 1 }) }, [
      rows,
      names(x),
    ]);
    expect(show(schema, { b: 0, c: 1 }, { set: ['/u', 1] })).toEqual({
      b: 1,
      c: 1,
      u: 1,
      ...shown,
    });
  });

  it('does so as well where a field of another type has the value and does not read it', () => {
    const schema = form({ a: number, c: number, v: writer({ '/p': [], '/a': 1 }) }, [
      { ...active('/a === 0'), properties: { p: { type: 'null' } } },
      rows,
      { properties: { p: { properties: { x: formula } } } },
    ]);
    expect(show(schema, { a: 0, c: 1 }, { set: ['/v', 1] })).toEqual({
      a: 1,
      c: 1,
      v: 1,
      p: { x: 4 },
    });
  });

  it('does so as well at a position that an inserted row pushes the last one to', () => {
    const schema = form({
      b: number,
      c: number,
      r: { type: 'array', items: object({}, { allOf: [rows, names(formula)] }) },
    });
    const initial = { b: 1, c: 1, r: [{ p: [5] }, { p: [6] }, { p: [7] }] };
    expect(
      show(schema, initial, { insert: ['/r', 0, { p: [2] }] }),
    ).toEqual({
      b: 1,
      c: 1,
      r: [{ p: [2] }, { p: [5] }, { p: [6] }, { p: { x: 4 } }],
    });
  });

  it('lets an input choose the place at once, for what it wrote shows', () => {
    const schema = form(
      {
        b: number,
        y: {
          ...number,
          default: 6,
          controls: {
            active: '/b === 1 && /p/0/m === undefined',
            inject: () => ({ '/q': 1 }),
          },
        },
      },
      [
        { properties: { p: { properties: {} } } },
        { properties: { p: { items: { properties: {} }, ...active('/b === 1') } } },
      ],
    );
    expect(show(schema, {}, { overwrite: { b: 1, p: [{ m: '7' }] } })).toEqual({
      b: 1,
      p: [{ m: '7' }],
    });
  });
});

/** Every value is the answer of the Lean model. */
describe('a list that waits a step behind the names of its address', () => {
  const schema = (write: object) =>
    form({ a: number, u: writer(write), w: writer({ '/a': 1, '/u': 1 }) }, [
      { ...active('/a === 1'), ...rows },
      { properties: { p: { properties: { x: number }, ...active('/a === 1') } } },
    ]);

  it.each([
    ['a position', { '/p/0': 9 }, 9],
    ['the list', { '/p': [8] }, 8],
    ['an equal list', { '/p': [7] }, 7],
  ])('gives its rows what a handler writes as %s', (_title, write, row) => {
    expect(
      show(schema(write), { a: 0, p: [7] }, { set: ['/w', 1] }),
    ).toEqual({ a: 1, u: 1, w: 1, p: [row] });
  });

  it('has the rows that no declaration gives a field itself', () => {
    const plain = form({ a: number, u: writer({ '/p/0': 3 }) }, [
      { ...active('/a === 1'), properties: { p: { type: 'object' } } },
      { properties: { p: { type: ['object', 'array'] } } },
    ]);
    expect(
      show(plain, { a: 1, p: [1] }, { merge: { u: 1, a: 0 } }),
    ).toEqual({ a: 0, u: 1, p: [3] });
  });

  it('shows the rows that a list of a hidden field had', () => {
    const hidden = form({ b: number }, [rows, names(number)]);
    expect(
      show(hidden, { b: 0, p: [5] }, { set: ['/b', 1] }),
    ).toEqual({ b: 1, p: [5] });
  });
});
