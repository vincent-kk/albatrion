import { describe, expect, it } from 'vitest';

import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, applyInput, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
const list = (items?: object) => ({ type: 'array', ...(items && { items }) });
const object = (properties: object, ...allOf: object[]) => ({
  type: 'object',
  properties,
  ...(allOf.length > 0 && { allOf }),
});
const fragment = (active: string, properties: object) => ({
  controls: { active },
  properties,
});
const shown = (active: string, field: object) => ({
  ...field,
  controls: { active },
});
/** Object or row whose `g` has a default until `y` is 1, which leaves an empty object behind. */
const waiting = object(
  {},
  fragment('/y !== 1', { g: { ...number, default: 8 } }),
);
const y = { ...number, default: 1 };
/** `p` and the default of `y` appear together. */
const appearing = (p: object, ...others: object[]) =>
  object({ on: number }, fragment('/on === 1', { p, y }), ...others);
/** `p` is hidden by its own condition until the default of `y` appears. */
const hidden = (p: object) =>
  object({ on: number, p }, fragment('/on === 1', { y }));

type Case = readonly [
  title: string,
  schema: object,
  initial: unknown,
  inputs: readonly Input[],
  last: unknown,
];
const open: Input = { set: ['/on', 1] };

/** Every result is the answer of the Lean model. */
describe('the fields below an object that appears', () => {
  it.each<Case>([
    [
      'wait where the input wrote a number',
      appearing(waiting),
      {},
      [{ merge: { on: 1, p: 3 } }],
      { on: 1, y: 1 },
    ],
    [
      'wait where the input wrote null',
      appearing(waiting),
      {},
      [{ merge: { on: 1, p: null } }],
      { on: 1, y: 1 },
    ],
    [
      'wait where the form opened with a number',
      appearing(waiting),
      { on: 1, p: 3 },
      [],
      { on: 1, y: 1 },
    ],
    [
      'wait where another type showed a value',
      appearing(waiting, fragment('/on === 2', { p: number })),
      { on: 2, p: 3 },
      [open],
      { on: 1, y: 1 },
    ],
    [
      'wait below a name the object around it held a number for',
      appearing(object({ q: waiting })),
      { on: 0, p: { q: 3 } },
      [open],
      { on: 1, y: 1 },
    ],
  ])('%s', (_title, schema, initial, inputs, last) => {
    const { root, outputs } = replayInputs(
      schema as AuthoredSchema,
      initial,
      inputs,
    );
    expect(outputs.at(-1)).toEqual(last);
    expect([root.find('/p/g'), root.find('/p')!.value]).toEqual([
      null,
      undefined,
    ]);
  });

  it('appear at once where the object kept a number while it was hidden', () => {
    const { root } = replayInputs(
      hidden(shown('/on === 1', waiting)) as AuthoredSchema,
      { on: 0, p: 3 },
      [open],
    );
    expect(root.find('/p')!.value).toEqual({});
  });
});

/** Every result is the answer of the Lean model. */
describe('a row appears with its list where the conditions could read it', () => {
  it.each<Case>([
    [
      'not in a list that was hidden',
      hidden(shown('/on === 1', list(waiting))),
      { on: 0, p: [3] },
      [open],
      { on: 1, p: [undefined], y: 1 },
    ],
    [
      'though the row was hidden itself',
      hidden(list(shown('/on === 1', waiting))),
      { on: 0, p: [3] },
      [open],
      { on: 1, p: [{}], y: 1 },
    ],
    [
      'and its fields wait where it was a number',
      appearing(list(waiting)),
      {},
      [{ merge: { on: 1, p: [3] } }],
      { on: 1, p: [undefined], y: 1 },
    ],
    [
      'up to the length of what was written there',
      object(
        {
          on: number,
          k: shown('../on === 1', { ...number, default: 1 }),
          p: shown('/k === 1', list(waiting)),
        },
        fragment('/k === 1', { y }),
      ),
      { on: 0, p: [3, 3] },
      [{ merge: { on: 1, p: [{}] } }],
      { on: 1, k: 1, p: [{}, undefined], y: 1 },
    ],
  ])('%s', (_title, schema, initial, inputs, last) => {
    const { outputs } = replayInputs(schema as AuthoredSchema, initial, inputs);
    expect(outputs.at(-1)).toEqual(last);
  });

  it.each([
    ['one input after another', [{ v: 6 }], { set: ['/m', 0] }],
    [
      'an input that writes the list anew',
      [{ v: 6 }, { v: 7 }],
      { overwrite: { m: 0, t: 1, d: [{ v: 8 }] } },
    ],
  ] as [string, object[], Input][])(
    'as soon as its list where the object above showed the list, by %s',
    (_title, written, next) => {
      // `t` leaves one step after `on` shows the list, so only a row that appears at once has `x` for a step.
      const form = object({
        m: number,
        on: { ...number, controls: { derived: '../m + 1' } },
        t: shown('/on !== 1', { ...number, default: 1 }),
        d: shown(
          '/on === 1',
          list(
            object({
              v: number,
              x: shown('/t === 1', { ...number, default: 7 }),
              y: { ...number, controls: { derived: '../x' } },
            }),
          ),
        ),
      });
      const { outputs } = replayInputs(
        form as AuthoredSchema,
        { m: 1, d: [{ v: 5 }] },
        [{ overwrite: { m: 1, t: 1, d: written } }, next],
      );
      expect(outputs.at(-1)).toEqual({ m: 0, on: 1, d: [{ v: 5, y: 7 }] });
    },
  );

  it('whichever of its types the row shows', () => {
    const { outputs } = replayInputs(
      object(
        { on: number },
        fragment('/on === 2', { p: list(number) }),
        fragment('/on === 1', { p: list(waiting), y }),
      ) as AuthoredSchema,
      { on: 2, p: [4] },
      [{ set: ['/on', 3] }, open],
    );
    expect(outputs.at(-1)).toEqual({ on: 1, p: [undefined], y: 1 });
  });

  it('not in a list that had no type in common with a number', () => {
    const root = buildFieldNodeTree({
      jsonSchema: object(
        { on: number, p: list(waiting) },
        fragment('/on === 1', { y }),
        fragment('/on !== 1', { p: number }),
      ) as AuthoredSchema,
      defaultValue: { on: 0, p: [4] },
    }) as FieldNode;
    expect(() => mountFieldNode(root)).toThrow('conflict');
    applyInput(root, open);
    expect(root.outputValue).toEqual({ on: 1, p: [undefined], y: 1 });
  });
});
