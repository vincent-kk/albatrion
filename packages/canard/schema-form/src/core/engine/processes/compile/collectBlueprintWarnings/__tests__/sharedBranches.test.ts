import { expect, it } from 'vitest';

import { writeOut } from '../../../../__tests__/fixtures/writeOut';
import { blueprint } from '../..';

/** A definition in a branch is warned of as if it were written there, wherever else it stands. */
const number = { type: 'number' };
const refer = (name: string) => ({ $ref: '#/$defs/' + name });
const $defs = {
  choice: {
    type: 'object',
    properties: { k: number },
    if: { properties: { k: { const: 1 } } },
    then: { properties: { t: number } },
  },
  toChoice: refer('choice'),
  closed: { additionalProperties: false, not: { required: ['k'] } },
  toClosed: refer('closed'),
};
/** List the codes and the places of the warnings, by the names of the form. */
const listWarnings = (schema: object) => {
  const warnings: string[] = [];
  blueprint(schema as Parameters<typeof blueprint>[0], {
    collect: ({ code, schemaPath }) =>
      warnings.push(`${code} ${schemaPath.replace(/__\d+/g, '')}`),
  });
  return [...new Set(warnings)].sort();
};

it.each<[string, object]>([
  ['an open branch', { anyOf: [refer('choice')] }],
  [
    'an open branch, and deeper in a piece',
    { allOf: [{ allOf: [refer('choice')] }], anyOf: [refer('choice')] },
  ],
  [
    'an open branch, and in a piece of the branch before it',
    { anyOf: [{ allOf: [refer('choice')] }, refer('choice')] },
  ],
  [
    'an open branch by way of another one, and in a piece of the branch before it',
    { anyOf: [{ allOf: [refer('toChoice')] }, refer('toChoice')] },
  ],
  [
    'a piece by way of another one, and in a branch of the piece before it',
    { allOf: [{ anyOf: [refer('toClosed')] }, refer('toClosed')] },
  ],
])('warns of a definition in %s as of one that is written out', (_, stated) => {
  const p = { type: 'object', ...stated };
  const form = { type: 'object', properties: { p }, $defs };
  const expected = listWarnings(writeOut(form));
  expect(expected.length).toBeGreaterThan(0);
  expect(listWarnings(form)).toEqual(expected);
});
