import { describe, expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import type { AuthoredSchema } from '../../../../foundations/types/jsonSchema';
import { blueprint } from '../..';

/** A mistake in a definition is told however many ways lead to the definition. */
const number = { type: 'number' };
const refer = (name: string) => ({ $ref: '#/$defs/' + name });
type Bring = (next: object, level: number) => object;
/** Two ways that can be open together. */
const byPieces: Bring = (next, level) => ({
  allOf: [1, 2].map((way) => ({
    ...next,
    controls: { active: `./k !== ${2 * level + way}` },
  })),
});
/** Two ways of which one is open. */
const byChoice: Bring = (next, level) => ({
  if: { properties: { k: { const: level } } },
  then: next,
  else: next,
});
/** A field that takes its value whole and names a child, which it has not. */
const p = {
  type: 'object',
  properties: { x: number },
  options: { terminal: true },
  controls: { fields: [{ targets: ['x'], controls: { active: '/k === 1' } }] },
};
/** Read the code a form is refused with, where so many levels bring the next one by two ways each. */
const readRefusal = (levels: number, bring: Bring, last: object) => {
  const chain = Array.from({ length: levels }, (_, level) => [
    `D${level}`,
    { type: 'object', ...bring(refer(`D${level + 1}`), level) },
  ]);
  const schema = {
    type: 'object',
    properties: { k: number },
    allOf: [refer('D0')],
    $defs: { ...Object.fromEntries(chain), [`D${levels}`]: last },
  };
  try {
    blueprint(schema as AuthoredSchema);
  } catch (error) {
    return Object(error).code;
  }
  return undefined;
};

describe('a field that takes its value whole and names a child', () => {
  const refused = FormErrorCode.ChildrenTargetNotFound;

  it.each([1, 5, 6, 7, 8, 40])('is refused behind %i levels of pieces', (levels) => {
    expect(readRefusal(levels, byPieces, { type: 'object', properties: { p } })).toBe(refused);
  });

  it.each([1, 5, 6, 7, 8, 40])('is refused behind %i levels of choices as an alternative that nothing chooses', (levels) => {
    const last = { type: 'object', anyOf: [{ properties: { p } }] };
    expect(readRefusal(levels, byChoice, last)).toBe(refused);
  });

  it('opens where another way can be open too, because then none is the only shape', () => {
    const last = { type: 'object', anyOf: [{ properties: { p } }] };
    expect(readRefusal(3, byPieces, last)).toBeUndefined();
    expect(readRefusal(40, byPieces, last)).toBeUndefined();
  });
});
