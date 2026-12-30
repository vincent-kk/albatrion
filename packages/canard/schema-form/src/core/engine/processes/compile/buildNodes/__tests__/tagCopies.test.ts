import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../../../../foundations/types/jsonSchema';

const NUMBER = { type: 'number' };
const ACTIVE = { active: '/g === 1' };

/** Open a form whose first branch takes the tags 1 and 2 and states more about its tag, and whose second one takes 3. */
const open = (tag: object, load: object, host: object = {}, $defs: object = {}) =>
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs,
      properties: { g: NUMBER, out: NUMBER, ...host },
      controls: { discriminator: 'kind' },
      oneOf: [
        { properties: { kind: { ...NUMBER, enum: [1, 2], ...tag }, x: NUMBER } },
        { properties: { kind: { ...NUMBER, const: 3 }, z: NUMBER } },
      ],
    } as AuthoredSchema,
    defaultValue: load as never,
  });

/** Every value is the answer of the Lean model but for `if`, which it does not judge; `tag-copies` holds the wide forms. */
describe('a tag whose branch is not chosen', () => {
  it.each([
    ['a condition', { allOf: [{ default: 2, controls: ACTIVE }] }, {}, {}],
    ['a condition inside a piece', { allOf: [{ allOf: [{ default: 2, controls: ACTIVE }] }] }, {}, {}],
    ['a condition of a definition', { allOf: [{ $ref: '#/$defs/D' }] }, {}, { D: { default: 2, controls: ACTIVE } }],
    ['no condition beside a host that states the tag', { allOf: [{ default: 2 }] }, { kind: NUMBER }, {}],
    ['an if', { if: {}, then: { default: 2 } }, {}, {}],
    ['an else', { if: { const: 9 }, else: { default: 2 } }, {}, {}],
  ])('takes no default from a piece with %s', (_, tag, host, $defs) => {
    expect(open(tag, { g: 1 }, host, $defs).outputValue).toEqual({ g: 1 });
  });

  it('keeps its value beside a type and a formula of a piece, and gives them back to the chosen branch', () => {
    const typed = open({ allOf: [{ type: 'string', controls: ACTIVE }] }, { g: 1, kind: 3 });
    expect(typed.outputValue).toEqual({ g: 1, kind: 3 });
    const derived = open({ allOf: [{ controls: { ...ACTIVE, derived: '/out' } }] }, { g: 1, kind: 3, out: 1 });
    expect(derived.outputValue).toEqual({ g: 1, kind: 3, out: 1 });
    derived.find('/kind')!.setValue(2 as never);
    derived.find('/out')!.setValue(2 as never);
    derived.find('/out')!.setValue(1 as never);
    expect(derived.outputValue).toEqual({ g: 1, kind: 1, out: 1 });
  });

  it('shows the title of a piece in the chosen branch alone', () => {
    const root = open({ allOf: [{ title: 'T', controls: ACTIVE }] }, { g: 1, kind: 3 });
    const readTitle = () => (root.find('/kind')!.jsonSchema as { title?: string }).title;
    expect(readTitle()).toBeUndefined();
    root.find('/kind')!.setValue(1 as never);
    expect(readTitle()).toBe('T');
  });

  it('shows whatever condition a definition of the tag states', () => {
    const $defs = { K: { ...NUMBER, enum: [1, 2], controls: ACTIVE } };
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        $defs,
        properties: { g: NUMBER },
        controls: { discriminator: 'kind' },
        oneOf: [
          { properties: { kind: { $ref: '#/$defs/K' } } },
          { properties: { kind: { ...NUMBER, const: 3 } } },
        ],
      } as AuthoredSchema,
      defaultValue: { g: 0, kind: 3 } as never,
    });
    expect(root.outputValue).toEqual({ g: 0, kind: 3 });
  });

  it('asks no `if` of its tag for another branch', () => {
    const asked: unknown[] = [];
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        controls: { discriminator: 'kind' },
        oneOf: [
          { properties: { kind: { ...NUMBER, enum: [1, 2], if: { const: 1 }, then: { title: 'one' }, else: { title: 'two' } } } },
          { properties: { kind: { ...NUMBER, const: 3 } } },
        ],
      } as AuthoredSchema,
      defaultValue: { kind: 3 } as never,
      validator: {
        compile: () => () => null,
        compileGuard: () => (value: unknown) => {
          asked.push(value);
          return value === 1;
        },
      } as never,
    });
    expect(asked).toEqual([]);
    root.find('/kind')!.setValue(2 as never);
    expect(asked).toContain(2);
    expect(root.find('/kind')!.jsonSchema).toHaveProperty('title', 'two');
  });
});
