import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type FieldNode, SetValueOption } from '@/schema-form/core/surface';

const number = { type: 'number' } as const;
const OPENED = {
  show: 1,
  rows: [
    { k: 1, sub: [1, 2] },
    { k: 2, sub: [3] },
  ],
};
const open = () =>
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        show: number,
        rows: {
          type: 'array',
          items: {
            type: 'object',
            controls: { active: '#/show === 1' },
            properties: { k: number, sub: { type: 'array', items: number } },
          },
        },
      },
    },
    defaultValue: OPENED,
  }) as unknown as FieldNode;
const find = (form: FieldNode, path: string) => form.find(path) as FieldNode;
type ListNode = Extract<FieldNode, { type: 'array' }>;

const HIDDEN_BY: Record<string, (form: FieldNode, show: number) => void> = {
  'its condition': (form, show) => find(form, '/show').setValue(show),
  'a merge': (form, show) => form.setValue({ show }, SetValueOption.Merge),
  'a whole write': (form, show) => form.setValue({ ...OPENED, show }),
};
const VERBS: readonly [
  name: string,
  act: (list: ListNode) => unknown,
  rows: readonly unknown[],
][] = [
  ['update', (list) => list.update(0, { k: 7 }), OPENED.rows],
  ['remove', (list) => list.remove(0), OPENED.rows.slice(1)],
  ['pop', (list) => list.pop(), OPENED.rows.slice(0, 1)],
  ['insert', (list) => list.insert(0, { k: 9 }), [{ k: 9 }, ...OPENED.rows]],
  ['clear', (list) => list.clear(), []],
];

// A hidden row has a place in the list and no node, however it was hidden.
it.each(
  Object.entries(HIDDEN_BY).flatMap(([way, hide]) =>
    VERBS.map(([name, act, rows]) => ({ way, name, hide, act, rows })),
  ),
)('edits a row hidden by $way with $name', ({ hide, act, rows }) => {
  const form = open();
  const former = find(form, '/rows/0');
  hide(form, 0);
  act(find(form, '/rows') as ListNode);
  find(form, '/show').setValue(1);
  expect(form.outputValue).toEqual({
    show: 1,
    ...(rows.length > 0 && { rows }),
  });
  expect(Reflect.get(former, 'isDetached')).toBe(true);
  if (rows.length > 0) expect(find(form, '/rows/0')).not.toBe(former);
});
