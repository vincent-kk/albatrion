import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import type { FieldNode } from '@/schema-form/core/surface';

const number = { type: 'number' };
const text = { type: 'string' };
/** What stands beside the declarations of the field and says nothing about its settings. */
const PIECES = {
  alone: [],
  'beside a piece': [{ title: 'a' }],
  'beside a piece that applies': [{ title: 'a', controls: { active: '../s !== 9' } }],
  'beside a piece that does not': [{ title: 'a', controls: { active: '../s === 9' } }],
};
/** The handler writes the number to `out`. */
const write = (value: number) => ({ inject: () => ({ '/out': value }) });

interface Case {
  /** The definition the field refers to, what stands beside the reference, and a piece after both. */
  readonly target: object;
  readonly use: object;
  readonly piece?: object;
  readonly value?: unknown;
  /** The output after the load, and after `s` turned from 1 to 2 and `u` from 5 to 6. */
  readonly outputs: readonly [object, object];
}
const CASES: Record<string, Case> = {
  'the default of the use': {
    target: { ...number, default: 3 },
    use: { default: 4 },
    outputs: [{ field: 4 }, { field: 4 }],
  },
  'the default of a piece over that of the use': {
    target: { ...number, default: 3 },
    use: { default: 4 },
    piece: { default: 6 },
    outputs: [{ field: 6 }, { field: 6 }],
  },
  'a default and a formula of two declarations': {
    target: { ...number, default: 3 },
    use: { controls: { derived: '../s === 1 ? undefined : ../s' } },
    outputs: [{ field: 3 }, { field: 2 }],
  },
  'the formula of the use': {
    target: { ...number, controls: { derived: '../s' } },
    use: { controls: { derived: '../u' } },
    outputs: [{ field: 5 }, { field: 6 }],
  },
  'an empty text over the formula': {
    target: { ...number, controls: { derived: '../s' } },
    use: { controls: { derived: '' } },
    outputs: [{}, {}],
  },
  'the handler of the use': {
    target: { ...number, controls: write(11) },
    use: { controls: write(22) },
    outputs: [{ out: 22 }, { out: 22 }],
  },
  'the handler of the definition under other settings': {
    target: { ...number, controls: write(11) },
    use: { default: 7 },
    outputs: [{ field: 7, out: 11 }, { field: 7, out: 11 }],
  },
  '`omitEmpty: false` over `true`': {
    target: { ...text, options: { omitEmpty: true } },
    use: { options: { omitEmpty: false } },
    value: '',
    outputs: [{ field: '' }, { field: '' }],
  },
  '`omitTrailingEmpty: false` over `true`': {
    target: { type: 'array', items: number, options: { omitTrailingEmpty: true } },
    use: { options: { omitTrailingEmpty: false } },
    value: [1, null],
    outputs: [{ field: [1, undefined] }, { field: [1, undefined] }],
  },
  '`omitTrailingEmpty` beside another option': {
    target: { type: 'array', items: number, options: { omitTrailingEmpty: true } },
    use: { options: { omitEmpty: false } },
    piece: { title: 'b' },
    value: [1, null],
    outputs: [{ field: [1] }, { field: [1] }],
  },
};

describe.each(Object.entries(PIECES))('a field %s', (_, silent) => {
  it.each(Object.entries(CASES))('takes %s', (__, { target, use, piece, value, outputs }) => {
    const allOf = [...silent, ...(piece ? [piece] : [])];
    const field = { $ref: '#/$defs/target', ...use, ...(allOf.length > 0 && { allOf }) };
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: { s: number, u: number, field, out: number },
        $defs: { target },
      } as AuthoredSchema,
      defaultValue: { s: 1, u: 5, ...(value !== undefined && { field: value }) } as never,
    }) as FieldNode;
    expect(root.outputValue).toEqual({ s: 1, u: 5, ...outputs[0] });
    root.find('/s')!.setValue(2);
    root.find('/u')!.setValue(6);
    expect(root.outputValue).toEqual({ s: 2, u: 6, ...outputs[1] });
  });
});
