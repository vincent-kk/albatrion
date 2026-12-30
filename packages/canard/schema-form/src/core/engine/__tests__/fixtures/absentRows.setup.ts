import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

/**
 * Open a form with a list `q` in each of many rows, where every list says something else of its next row: its title is `T` with
 * the number of the row, and `on` while the condition of the outside, `/on === 1`, holds.
 * @param count - The number of rows.
 * @returns The form and its lists `q`, all of one template.
 */
export function openListsInRows(count: number): {
  root: FieldNode;
  lists: readonly FieldNode[];
} {
  const number = { type: 'number' };
  const titles = Array.from({ length: count }, (_, a) => ({
    title: 'T' + a,
    controls: { active: `../../a === ${a}` },
  }));
  const items = {
    ...number,
    allOf: [...titles, { title: 'on', controls: { active: '/on === 1' } }],
  };
  const row = { type: 'object', properties: { a: number, q: { type: 'array', items } } };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { on: number, p: { type: 'array', items: row } },
    } as never,
    defaultValue: {
      on: 0,
      p: Array.from({ length: count }, (_, a) => ({ a, q: [] })),
    } as never,
  }) as FieldNode;
  const lists = root.find('/p')!.children!.map(({ path }) => root.find(path + '/q')!);
  return { root, lists };
}
