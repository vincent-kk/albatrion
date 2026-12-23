import { expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
const string = { type: 'string' } as const;
const list = { type: 'array', items: string } as const;
const text = { type: 'object', properties: { s: string } } as const;
const when = (active: string, properties: Record<string, object>) => ({
  controls: { active },
  properties,
});
const omitEmpty = (value: boolean) => ({ options: { omitEmpty: value } });
const omitTrailingEmpty = (value: boolean) => ({
  options: { omitTrailingEmpty: value },
});
const form = (properties: Record<string, object>, ...allOf: object[]) =>
  ({
    type: 'object',
    properties: { on: number, ...properties },
    ...(allOf.length > 0 && { allOf }),
  }) as unknown as AuthoredSchema;

/** Every output is the answer of the Lean model. */
it.each<[string, AuthoredSchema, unknown, Input[], unknown[]]>([
  [
    'omitEmpty from a declaration that applies',
    form(
      { s: string, o: text },
      when('./on === 1', { s: omitEmpty(false), o: omitEmpty(false) }),
    ),
    { on: 0, s: '', o: {} },
    [{ set: ['/on', 1] }, { set: ['/on', 0] }],
    [{ on: 0 }, { on: 1, s: '', o: {} }, { on: 0 }],
  ],
  [
    'the last omitEmpty',
    form(
      { s: { ...string, ...omitEmpty(false) } },
      when('./on > 0', { s: omitEmpty(true) }),
      when('./on > 1', { s: omitEmpty(false) }),
    ),
    { on: 0, s: '' },
    [{ set: ['/on', 1] }, { set: ['/on', 2] }],
    [{ on: 0, s: '' }, { on: 1 }, { on: 2, s: '' }],
  ],
  [
    'a condition that reads the output',
    form(
      {
        s: string,
        z: { ...number, controls: { active: '../s === undefined' } },
      },
      when('./on === 1', { s: omitEmpty(false) }),
    ),
    { on: 0, s: '', z: 3 },
    [{ set: ['/on', 1] }, { set: ['/on', 0] }],
    [
      { on: 0, z: 3 },
      { on: 1, s: '' },
      { on: 0, z: 3 },
    ],
  ],
  [
    'a condition that reads the parent of the field',
    form({
      p: {
        type: 'object',
        properties: { q: text },
        allOf: [when('../on === 1', { q: omitEmpty(false) })],
      },
      y: { ...number, controls: { active: '../p/q === undefined' } },
      z: { ...number, controls: { active: '../p === undefined' } },
    }),
    { on: 0, p: { q: {} }, y: 1, z: 2 },
    [{ set: ['/on', 1] }, { set: ['/on', 0] }],
    [
      { on: 0, y: 1, z: 2 },
      { on: 1, p: { q: {} } },
      { on: 0, y: 1, z: 2 },
    ],
  ],
  [
    'the last omitTrailingEmpty',
    form(
      { l: { ...list, ...omitTrailingEmpty(true) } },
      when('./on === 1', { l: omitTrailingEmpty(false) }),
    ),
    { on: 0, l: ['a', ''] },
    [{ set: ['/on', 1] }, { set: ['/on', 0] }],
    [
      { on: 0, l: ['a'] },
      { on: 1, l: ['a', ''] },
      { on: 0, l: ['a'] },
    ],
  ],
  [
    'omitTrailingEmpty at a field that is no list',
    form({ s: { ...string, ...omitTrailingEmpty(true) } }),
    { on: 0, s: 'a' },
    [{ set: ['/on', 1] }],
    [
      { on: 0, s: 'a' },
      { on: 1, s: 'a' },
    ],
  ],
  [
    'a branch that keeps what its own condition reads, from the first load on',
    form({ s: string }, when('./s !== undefined', { s: omitEmpty(false) })),
    { s: '' },
    [{ set: ['/on', 1] }],
    [{ s: '' }, { on: 1, s: '' }],
  ],
  [
    'a position its list trims',
    form({
      l: { ...list, ...omitTrailingEmpty(true) },
      z: { ...number, controls: { active: "../l/0 === ''" } },
    }),
    { l: ['', 'a'], z: 1 },
    [{ set: ['/l/1', ''] }, { set: ['/l/1', 'b'] }],
    [{ l: ['', 'a'], z: 1 }, {}, { l: ['', 'b'], z: 1 }],
  ],
])('follows %s', (_title, schema, initial, inputs, outputs) => {
  expect(replayInputs(schema, initial, inputs).outputs).toEqual(outputs);
});

it('tells an item that its list starts or stops trimming it', () => {
  const schema = form(
    { l: list },
    when('./on === 1', { l: omitTrailingEmpty(true) }),
  );
  const { root } = replayInputs(schema, { on: 0, l: ['a', ''] }, []);
  const item = root.find('/l/1')!;
  let notices = 0;
  item.subscribe(() => void notices++);
  root.find('/on')!.setValue(1);
  expect([item.value, item.outputValue, notices]).toEqual(['', undefined, 1]);
  root.find('/on')!.setValue(0);
  expect([item.outputValue, notices]).toEqual(['', 2]);
});
