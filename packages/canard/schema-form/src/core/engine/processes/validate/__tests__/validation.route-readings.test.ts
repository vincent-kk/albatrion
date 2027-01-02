import { expect, it } from 'vitest';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';

import type { ReadingBase } from '../utils/route/isOffUnionBranchIssue/routeIndex';
import { walkReading } from '../utils/route/isOffUnionBranchIssue/walkReading';

/** Authored object the readings are walked from. */
const schema: BlueprintSchema = {
  properties: {
    value: { type: 'string', minLength: 3 },
    'a/b': { pattern: '^a' },
    'a~b': { pattern: '^b' },
    blocked: false,
  },
  items: [{ maxLength: 1 }],
  oneOf: [{ required: ['value'] }],
  then: { $ref: '#/$defs/any' },
};

/** The object read as a chain object, without a host constraint. */
const base: ReadingBase = {
  schema,
  pointer: '#/$defs/s',
  isRootWithoutReference: false,
};

/** The same object read as the root with no reference on the way. */
const rootBase: ReadingBase = {
  schema,
  pointer: '#',
  isRootWithoutReference: true,
};

/**
 * Walk a written rest path and keep only the verdict and the base host depth.
 * @param from - Base of the reading.
 * @param rest - Rest path as written in a normalized location, failing keyword excluded.
 * @param tokens - Decoded evaluated instance tokens.
 * @param keyword - Failing keyword.
 * @returns The verdict, with the base host depth for a walked reading.
 */
const verdict = (
  from: ReadingBase,
  rest: string,
  tokens: readonly string[],
  keyword: string,
) => {
  const raw = rest ? rest.split('/') : [];
  const decoded = raw.map((token) =>
    token.replace(/~1/g, '/').replace(/~0/g, '~'),
  );
  const walk = walkReading(from, decoded, tokens, keyword);
  return walk.kind === 'walked' ? `walked at ${walk.hostDepth}` : walk.kind;
};

it.each([
  [
    'a property step whose token matches',
    base,
    'properties/value',
    ['p', 'value'],
    'minLength',
    'walked at 1',
  ],
  ['a tuple step', base, 'items/0', ['p', '0'], 'maxLength', 'walked at 1'],
  ['a union step', base, 'oneOf/0', ['p'], 'required', 'walked at 1'],
  [
    'a false schema at a property',
    base,
    'properties/blocked',
    ['blocked'],
    'false schema',
    'walked at 0',
  ],
  [
    'an escaped name decoded from ~1',
    base,
    'properties/a~1b',
    ['a/b'],
    'pattern',
    'walked at 0',
  ],
  [
    'an escaped name decoded from ~0',
    base,
    'properties/a~0b',
    ['a~b'],
    'pattern',
    'walked at 0',
  ],
  [
    'the root without a reference at the root node',
    rootBase,
    'properties/value',
    ['value'],
    'minLength',
    'walked at 0',
  ],
  [
    'a step outside the table',
    base,
    '$ref/minLength',
    ['value'],
    'minLength',
    'impossible',
  ],
  [
    'a step the object does not hold',
    base,
    'allOf/0',
    [],
    'minLength',
    'impossible',
  ],
  [
    'a property name the object does not hold',
    base,
    'properties/other',
    ['other'],
    'minLength',
    'impossible',
  ],
  [
    'a property step whose token differs',
    base,
    'properties/value',
    ['other'],
    'minLength',
    'impossible',
  ],
  [
    'more moves than instance tokens',
    base,
    'properties/value',
    [],
    'minLength',
    'impossible',
  ],
  [
    'an end object without the failing keyword',
    base,
    'properties/value',
    ['value'],
    'maxLength',
    'impossible',
  ],
  [
    'a false schema keyword at an object that is not false',
    base,
    'properties/value',
    ['value'],
    'false schema',
    'impossible',
  ],
  [
    'the root without a reference below the root node',
    rootBase,
    'properties/value',
    ['p', 'value'],
    'minLength',
    'impossible',
  ],
  [
    'a missing name written with an escape sequence',
    base,
    'properties/a~1c',
    ['a/c'],
    'pattern',
    'impossible',
  ],
  [
    'a missing name written with a percent sign',
    base,
    'properties/a%25b',
    ['a%25b'],
    'pattern',
    'impossible',
  ],
] as const)(
  'walks a reading through %s to its verdict',
  (_, from, rest, tokens, keyword, expected) => {
    expect(verdict(from, rest, tokens, keyword)).toBe(expected);
  },
);
