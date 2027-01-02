import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
const fragment = (active: string, properties: object) => ({
  controls: { active },
  properties,
});
/** An object whose field `p` belongs to the branch that the key `kind` chooses with `tag`. */
const tagged = (tag: unknown, properties: object = {}, ...allOf: object[]) =>
  ({
    type: 'object',
    properties: { on: number, ...properties },
    controls: { discriminator: 'kind' },
    oneOf: [
      { properties: { kind: { type: typeof tag, const: tag }, p: number } },
    ],
    allOf,
  }) as AuthoredSchema;
const pick = (value: unknown): Input => ({ set: ['/kind', value] });

type Case = [
  title: string,
  schema: AuthoredSchema,
  initial: unknown,
  inputs: Input[],
  results: unknown[],
];

/** Every result is the answer of the Lean model. */
describe('a discriminator key without a matching branch', () => {
  it.each<Case>([
    [
      'shows any value as it is where the tags are numbers',
      tagged(1),
      { kind: '?' },
      [pick(true), pick('1'), pick([1])],
      [{ kind: '?' }, { kind: true }, { kind: '1' }, { kind: [1] }],
    ],
    [
      'shows a number as it is where the tags are strings',
      tagged('a'),
      { kind: 5 },
      [pick('a'), pick(false)],
      [{ kind: 5 }, { kind: 'a' }, { kind: false }],
    ],
    [
      'converts it where the object declares its type',
      tagged(1, { kind: number }),
      { kind: '?' },
      [pick('1')],
      [{}, { kind: 1 }],
    ],
    [
      'converts it to the type of the branch that applies when it is written',
      tagged(1),
      { kind: 1 },
      [pick('1'), pick('x'), pick('1')],
      [{ kind: 1 }, { kind: 1 }, { kind: 'x' }, { kind: '1' }],
    ],
    [
      'shows it as it is after a branch whose tag has no type',
      {
        type: 'object',
        properties: {},
        controls: { discriminator: 'kind' },
        oneOf: [{ properties: { kind: { const: 1 } } }],
      },
      { kind: 1 },
      [pick('x'), pick(5), pick(1)],
      [{ kind: 1 }, { kind: 'x' }, { kind: 5 }, { kind: 1 }],
    ],
  ])('%s', (_title, schema, initial, inputs, results) => {
    expect(replayInputs(schema, initial, inputs).outputs).toEqual(results);
  });
});

/**
 * Every result is the answer of the Lean model. A key `p` is lost when a field opens there later, so it tells whether a
 * condition held on the loaded data or only once a branch applied.
 */
describe('a condition on loaded data that only a branch declares', () => {
  const chosen = (kind: string, below: object, reads: string) =>
    [
      {
        type: 'object',
        properties: {},
        controls: { discriminator: 'kind' },
        oneOf: [
          { properties: { kind: { type: 'string', const: 'a' }, s: below } },
        ],
        allOf: [fragment(reads + ' === 1', { p: number })],
      } as AuthoredSchema,
      kind,
    ] as const;
  const nested = { type: 'object', properties: { k: number } };

  it.each([
    ['a value, not chosen', chosen('b', number, './s'), '1', { s: '1', p: 3 }],
    ['a value, chosen', chosen('a', number, './s'), '1', { s: 1 }],
    [
      'a value in an object, not chosen',
      chosen('b', nested, './s/k'),
      { k: '1' },
      { s: { k: '1' }, p: 3 },
    ],
    [
      'a value in an object, chosen',
      chosen('a', nested, './s/k'),
      { k: '1' },
      { s: { k: 1 } },
    ],
  ])('reads it raw: %s', (_title, [schema, kind], s, result) => {
    const { outputs } = replayInputs(schema, { kind, s, p: 3 }, []);
    expect(outputs).toEqual([{ kind, ...result }]);
  });

  it('reads a key raw in an object that a condition shows', () => {
    const controls = { discriminator: 'kind', active: '/on === 1' };
    const c: object = { ...tagged(1), controls };
    const shown: AuthoredSchema = {
      type: 'object',
      properties: { on: number, c },
    };
    const input = { on: 1, c: { kind: '1', p: 3 } };
    expect(replayInputs(shown, input, []).outputs).toEqual([input]);
  });
});
