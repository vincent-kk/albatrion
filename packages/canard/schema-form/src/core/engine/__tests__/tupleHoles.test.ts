/* eslint-disable no-sparse-arrays -- a place of a tuple without a schema is what these tests are about */
import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { ArrayNode, FieldNode } from '@/schema-form/core/surface';

const STRING = { type: 'string' };
const NUMBER = { type: 'number' };

/** Open a form that is one list. */
const open = (list: object, rows: readonly unknown[]) => {
  const jsonSchema = { type: 'object', properties: { rows: { type: 'array', ...list } } };
  const root = nodeFromJSONSchema({
    jsonSchema: jsonSchema as Parameters<typeof nodeFromJSONSchema>[0]['jsonSchema'],
    defaultValue: { rows },
  }) as FieldNode;
  return { root, rows: root.find('/rows') as ArrayNode };
};
const listFields = ({ children }: ArrayNode) =>
  (children ?? []).map(({ path, type }) => path + ' ' + type);

/** A JSON text has no such tuple, so the model has no answer. A place without a schema is one behind the tuple that no `items` declares. */
describe('a place of a tuple without a schema', () => {
  it.each([
    ['a hole', [, STRING]],
    ['undefined', [undefined, STRING]],
  ])('written as %s leaves the other places where they are', (_as, prefixItems) => {
    const { root, rows } = open({ prefixItems }, [1, 2, 3]);
    expect(listFields(rows)).toEqual(['/rows/1 string']);
    expect(root.outputValue).toEqual({ rows: [1, '2', 3] });
    expect(root.find('/rows/0')).toBeNull();
  });

  it('is not declared by the items behind the tuple, but by those of another declaration', () => {
    const own = open({ prefixItems: [, STRING], items: NUMBER }, ['1', 2, '3']);
    expect(listFields(own.rows)).toEqual(['/rows/1 string', '/rows/2 number']);
    expect(own.root.outputValue).toEqual({ rows: ['1', '2', 3] });
    const other = open(
      { prefixItems: [, NUMBER], allOf: [{ items: NUMBER }] },
      ['1', 2],
    );
    expect(listFields(other.rows)).toEqual(['/rows/0 number', '/rows/1 number']);
    const piece = open(
      { prefixItems: [, STRING], allOf: [{ prefixItems: [NUMBER] }] },
      ['1', 2],
    );
    expect(listFields(piece.rows)).toEqual(['/rows/0 number', '/rows/1 string']);
  });

  it('ends the tuple where it is the last one', () => {
    const { root, rows } = open({ prefixItems: [STRING, ,], items: NUMBER }, [1, '2', '3']);
    expect(listFields(rows)).toEqual(['/rows/0 string', '/rows/2 number']);
    expect(root.outputValue).toEqual({ rows: ['1', '2', 3] });
  });

  it.each([
    { how: 'before a row', prefixItems: [, STRING], rows: [], shown: [{}, STRING] },
    { how: 'between two', prefixItems: [STRING, , STRING], rows: ['a', 1], shown: [STRING, {}, STRING] },
    { how: 'before the repeated row', prefixItems: [STRING, ,], rows: [], shown: [STRING, {}] },
  ])('is shown empty by the list $how, so that each row is shown where it stands', ({ prefixItems, rows, shown }) => {
    const list = open({ prefixItems, items: NUMBER }, rows).rows;
    expect(list.jsonSchema).toMatchObject({ prefixItems: shown, items: NUMBER });
  });

  it('is not shown at the end of a list that declares no row behind it', () => {
    expect(open({ prefixItems: [STRING, ,] }, []).rows.jsonSchema).toMatchObject({ prefixItems: [STRING] });
    for (const keyword of ['prefixItems', 'items'])
      for (const rows of [[], [1, 'y', 3]])
        expect(open({ [keyword]: [, ,] }, rows).rows.jsonSchema).not.toHaveProperty(keyword);
  });

  it('takes what a row showed that moves there, as a place behind the tuple does', () => {
    const { root, rows } = open({ prefixItems: [, STRING], items: NUMBER }, [0, 1, 2]);
    rows.remove(0);
    expect(root.outputValue).toEqual({ rows: ['1', '2'] });
    rows.insert(0, { any: true });
    expect(root.outputValue).toEqual({ rows: [{ any: true }, '1', 2] });
    expect(listFields(rows)).toEqual(['/rows/1 string', '/rows/2 number']);
  });
});
