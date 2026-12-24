import { expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, applyInput, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
const form = (properties: Record<string, object>, shown?: object) =>
  ({
    type: 'object',
    properties: { on: number, ...properties },
    ...(shown && {
      allOf: [{ controls: { active: './on === 1' }, properties: shown }],
    }),
  }) as unknown as AuthoredSchema;
const record = (properties: Record<string, object>, value: unknown) => ({
  type: 'object',
  properties,
  default: value,
});

/**
 * A field takes the default of the declarations that apply when it appears: a child its own first, then its part of the
 * default of its parent. The model takes no default with content for a container, so these follow DECISIONS.md.
 */
it.each<[string, AuthoredSchema, unknown, Input[], unknown[]]>([
  [
    'gives a child its own default before the part of the parent',
    form({
      o: record(
        { a: number, b: { ...number, default: 5 } },
        { a: 1, b: 2, x: 9 },
      ),
    }),
    {},
    [],
    [{ o: { a: 1, b: 5, x: 9 } }],
  ],
  [
    'fills an object and a list a fragment declares, once',
    form(
      {},
      {
        o: record({ a: number }, { a: 1 }),
        l: { type: 'array', items: number, default: [1, 2] },
      },
    ),
    { on: 0 },
    [
      { set: ['/on', 1] },
      { set: ['/l', []] },
      { set: ['/on', 0] },
      { set: ['/on', 1] },
    ],
    [
      { on: 0 },
      { on: 1, o: { a: 1 }, l: [1, 2] },
      { on: 1, o: { a: 1 } },
      { on: 0 },
      { on: 1, o: { a: 1 } },
    ],
  ],
  [
    'gives the part of the parent to a child that shows later',
    form(
      {},
      {
        o: record(
          { a: number, b: { ...number, controls: { active: '../a === 1' } } },
          { a: 2, b: 8 },
        ),
      },
    ),
    { on: 1 },
    [{ set: ['/o/a', 1] }],
    [
      { on: 1, o: { a: 2 } },
      { on: 1, o: { a: 1, b: 8 } },
    ],
  ],
  [
    'does not fill an object that shows before the fragment with the default applies',
    form(
      { o: { type: 'object', properties: { a: number } } },
      { o: { default: { a: 7 } } },
    ),
    { on: 0 },
    [{ set: ['/on', 1] }],
    [{ on: 0 }, { on: 1 }],
  ],
])('%s', (_title, schema, initial, inputs, outputs) => {
  expect(replayInputs(schema, initial, inputs).outputs).toEqual(outputs);
});

it('gives an object a value also when its child kept one equal to the default', () => {
  const p = { ...number, default: 9 };
  const { root } = replayInputs(
    form({}, { d: { type: 'object', properties: { p } } }),
    { on: 1 },
    [{ set: ['/on', 3] }, { overwrite: { on: 1 } }],
  );
  expect(root.find('/d')?.value).toEqual({ p: 9 });
  applyInput(root, { overwrite: { on: 1 } });
  expect(root.find('/d')?.value).toBeUndefined();
});
