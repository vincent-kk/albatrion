import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

import { writeOut } from '../../../../__tests__/fixtures/writeOut';
import type { AuthoredSchema } from '../../../../foundations/types/jsonSchema';

const NUMBER = { type: 'number' };
const PIECE = { controls: { active: '/h === 1' }, type: 'null' };
const FIELDS = { properties: { x: NUMBER } };

const open = (p: object, value: unknown) =>
  nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties: { h: NUMBER, p } } as AuthoredSchema,
    defaultValue: { h: 1, p: value } as never,
  }) as FieldNode;
/** Let the piece go and read what the field keeps. */
const leave = (root: FieldNode) => {
  root.find('/h')!.setValue(0 as never);
  return root.find('/p')!.value;
};

/** The values are answers of the model; the table `names-of-a-null-piece` holds the wide forms. */
describe('a field whose only type is null', () => {
  it.each([
    ['fields', FIELDS, 'object', { x: 2, q: 3 }, { q: 3 }],
    ['fields in a piece of it', { allOf: [FIELDS] }, 'object', { x: 2, q: 3 }, { q: 3 }],
    ['rows', { items: NUMBER }, 'array', [1, 2], [undefined, undefined]],
  ])('has the node of what a piece states: %s', (_, stated, type, value, left) => {
    const root = open({ allOf: [{ ...PIECE, ...stated }] }, value);
    expect(root.find('/p')!.type).toBe(type);
    expect(root.outputValue).toEqual({ h: 1 });
    expect(leave(root)).toEqual(left);
  });

  it('has the node of the piece that is the first to give children, whatever way of a shared one comes first', () => {
    const list = { ...PIECE, items: NUMBER };
    const form = {
      $defs: { Fields: FIELDS },
      type: 'object',
      properties: {
        h: NUMBER,
        p: {
          oneOf: [
            { type: 'null', allOf: [{ ...PIECE, $ref: '#/$defs/Fields' }] },
            list,
            { ...PIECE, $ref: '#/$defs/Fields' },
          ],
        },
      },
    };
    const types = [form, writeOut(form)].map(
      (jsonSchema) =>
        (nodeFromJSONSchema({ jsonSchema: jsonSchema as AuthoredSchema }) as FieldNode).find('/p')!.type,
    );
    expect(types).toEqual(['array', 'array']);
  });

  it('stays null where the piece states nothing below it', () => {
    const root = open({ allOf: [PIECE] }, { x: 2 });
    expect(root.find('/p')!.type).toBe('null');
    expect(leave(root)).toEqual({ x: 2 });
  });

  it('takes no children of an open branch that takes null alone', () => {
    const root = open({ oneOf: [{ type: 'null', ...FIELDS }] }, null);
    expect(root.find('/p')!.type).toBe('null');
    expect(root.find('/p')!.children ?? []).toHaveLength(0);
  });
});
