import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
const list = (items?: object) => ({ type: 'array', ...(items && { items }) });
const fragment = (active: string, properties: object) => ({
  controls: { active },
  properties,
});
const object = (properties: object, ...allOf: object[]) => ({
  type: 'object',
  properties,
  ...(allOf.length > 0 && { allOf }),
});
/** `v` is a field while the row has `c` at 1, and an undeclared key otherwise. */
const row = object({ c: number }, fragment('./c === 1', { v: number }));
const open: Input = { set: ['/on', 2] };

type Case = readonly [
  title: string,
  schema: object,
  initial: unknown,
  inputs: readonly Input[],
  last: unknown,
];
const settles = (
  _title: string,
  schema: object,
  initial: unknown,
  inputs: readonly Input[],
  last: unknown,
) => {
  const { outputs } = replayInputs(schema as AuthoredSchema, initial, inputs);
  expect(outputs.at(-1)).toEqual(last);
};

/** Every result is the answer of the Lean model. */
describe('a row of a list that declares none is read as it was written', () => {
  const form = object(
    { on: number, p: list() },
    fragment('/on === 2', { p: list(row) }),
  );
  it.each<Case>([
    [
      'when the form opens',
      form,
      { on: 2, p: [{ c: 1, v: 8 }] },
      [],
      { on: 2, p: [{ c: 1, v: 8 }] },
    ],
    [
      'when the input that writes it brings the declaration',
      form,
      { on: 1, p: [] },
      [{ merge: { on: 2, p: [{ c: 1, v: 8 }] } }],
      { on: 2, p: [{ c: 1, v: 8 }] },
    ],
    [
      'when the row around its list is declared as late',
      object(
        { on: number, p: list(list()) },
        fragment('/on === 2', { p: list(list(row)) }),
      ),
      { on: 2, p: [[{ c: 1, v: 8 }]] },
      [],
      { on: 2, p: [[{ c: 1, v: 8 }]] },
    ],
  ])('%s', settles);
});

/** Every result is the answer of the Lean model. */
describe('a row of a hidden list', () => {
  it.each<Case>([
    [
      'is read as the object above shows it, though the list held it before',
      object(
        { on: number, mode: number },
        fragment('/on === 1', { d: list() }),
        fragment('/on === 1 && /mode === 1', {
          d: list(
            object(
              { x: number },
              fragment('./x === 6', { b: { ...number, default: 7 } }),
            ),
          ),
        }),
      ),
      { on: 1, mode: 0, d: [{ x: 5 }] },
      [
        { set: ['/on', 0] },
        { merge: { d: [{ x: 6, b: 8 }] } },
        { merge: { mode: 1, on: 1 } },
      ],
      { on: 1, mode: 1, d: [{}] },
    ],
  ])('%s', settles);
});

/** Every result is the answer of the Lean model. */
describe('a row an insertion moved past the declared ones', () => {
  const kept = { ...number, default: 3 };
  it.each<Case>([
    [
      'gives the original of its field back where a field takes it',
      object(
        {
          on: number,
          l: { type: 'array', prefixItems: [object({ p: kept, h: number })] },
        },
        fragment('/on === 1', {
          l: list(object({ p: { ...number, default: 0 }, h: number })),
        }),
      ),
      {
        on: 0,
        l: [
          { p: 1, v: 6 },
          { h: 5, x: 1 },
          { p: 1, v: 6 },
        ],
      },
      [{ insert: ['/l', 0, { p: 0, h: 4 }] }, { set: ['/on', 1] }],
      { on: 1, l: [{ p: 0, h: 4 }, { p: 1, v: 6 }, { p: 0 }, { p: 0 }] },
    ],
  ])('%s', settles);
});

/** Every result is the answer of the Lean model. */
describe('a row shows nothing of a field that left it', () => {
  it.each<Case>([
    [
      'to its own conditions',
      object(
        { on: number, p: list() },
        fragment('/on === 2', {
          p: list(object({}, fragment('./v === undefined', { v: number }))),
        }),
      ),
      { on: 2, p: [{ v: 8 }] },
      [{ set: ['/on', 1] }, open],
      { on: 2, p: [{}] },
    ],
    [
      'to the object that takes its place, whose fields appear at once',
      object(
        { on: number, p: list() },
        fragment('/on === 1', { p: list(number) }),
        fragment('/on === 2', {
          p: list(
            object({}, fragment('/y !== 1', { g: { ...number, default: 8 } })),
          ),
          y: { ...number, default: 1 },
        }),
      ),
      { on: 1, p: [4] },
      [{ set: ['/on', 3] }, open],
      { on: 2, p: [{}], y: 1 },
    ],
  ])('%s', settles);
});
