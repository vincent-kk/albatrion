import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type FieldNode, SetValueOption } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const NUMBER = { type: 'number' };

/** Open a form whose `p` holds an object that a type hides while `g` is 1. */
const open = (type: object, p: unknown) =>
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { g: NUMBER, p: { allOf: [{ controls: { active: '/g === 1' }, ...type }] } },
    } as AuthoredSchema,
    defaultValue: { g: 1, p } as never,
  }) as FieldNode;
const merge = (root: FieldNode, patch: object) =>
  root.setValue(patch as never, SetValueOption.Merge);

/** The table `merged-while-hidden` holds the wide forms with the answers of the Lean model, which takes one input at a time. */
describe('a merge into an object that a type hides', () => {
  it.each([
    ['a number', NUMBER],
    ['a list', { type: 'array', items: NUMBER }],
    ['null', { type: 'null' }],
  ])('keeps the keys it does not name while %s applies', (_, type) => {
    const root = open(type, { q: 2 });
    merge(root, { p: { r: 1 } });
    merge(root, { p: {} });
    expect(root.outputValue).toEqual({ g: 1 });
    merge(root, { g: 0 });
    expect(root.outputValue).toEqual({ g: 0, p: { q: 2, r: 1 } });
  });

  it('keeps those of the merge before it in one batch', () => {
    const root = open(NUMBER, { q: 2 });
    root.batch(() => {
      merge(root, { p: { r: 1 } });
      merge(root, { p: { s: 3 } });
    });
    merge(root, { g: 0 });
    expect(root.outputValue).toEqual({ g: 0, p: { q: 2, r: 1, s: 3 } });
  });
});
