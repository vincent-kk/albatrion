import { expect, it } from 'vitest';

import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

/** `p` takes an object and a list. A form opens such a field while some field has a handler. */
const openMixedForm = (initial: unknown) => {
  const root = buildFieldNodeTree({
    jsonSchema: {
      type: 'object',
      properties: {
        go: {
          type: 'number',
          controls: {
            inject: (value: unknown) =>
              value === 1 ? { '/p': { x: 7 } } : undefined,
          },
        },
        p: {
          type: ['object', 'array'],
          properties: { x: { type: 'number' }, y: { type: 'number' } },
          items: { type: 'number' },
        },
      },
    } as any,
    defaultValue: initial,
  }) as unknown as FieldNode;
  mountFieldNode(root);
  return root;
};
const listChildren = (root: FieldNode) =>
  root.find('/p')!.children!.map(({ path }) => path);

it.each<[string, (root: any) => void, unknown]>([
  ['a caller', (root) => root.find('/p').setValue({ x: 7 }), { p: { x: 7 } }],
  ['a handler', (root) => root.find('/go').setValue(1), { go: 1, p: { x: 7 } }],
])(
  'lists only the fields of the object %s puts in the place of a list',
  (_, write, output) => {
    const root = openMixedForm({ p: [1, 2, 3] });
    expect(listChildren(root)).toEqual(['/p/0', '/p/1', '/p/2']);
    write(root);
    expect(root.outputValue).toEqual(output);
    expect(listChildren(root)).toEqual(['/p/x', '/p/y']);
    root.find('/p')!.setValue([4]);
    expect(listChildren(root)).toEqual(['/p/0']);
    root.find('/p')!.setValue({ y: 5 });
    expect(listChildren(root)).toEqual(['/p/x', '/p/y']);
  },
);
