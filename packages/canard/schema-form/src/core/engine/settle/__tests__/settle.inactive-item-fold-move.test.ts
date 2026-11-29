import { expect, it } from 'vitest';

import { mountPublicTree } from './fixtures/mountPublicTree';

it.each([
  ['insert', [null, 'first', 'second', 'third'], [null, 11, 22, 33]],
  ['remove', ['second', 'third'], [22, 33]],
] as const)(
  'restores both inactive item kinds at their new positions after %s',
  (edit, strings, numbers) => {
    const tree = mountPublicTree(
      {
        type: 'object',
        properties: {
          kind: { type: 'string' },
          list: {
            type: 'array',
            allOf: [
              {
                controls: { active: '../kind === "string"' },
                items: { type: 'string' },
              },
              {
                controls: { active: '../kind === "number"' },
                items: { type: 'number' },
              },
            ],
          },
        },
      },
      { kind: 'string', list: ['first', 'second', 'third'] },
    );
    const kind = tree.at('/kind');
    const list = tree.arrayAt('/list');
    kind.setValue('number');
    list.setValue([11, 22, 33]);
    kind.setValue('none');
    if (edit === 'insert') list.insert(0);
    else list.remove(0);

    kind.setValue('string');
    expect(tree.root.outputValue).toEqual({ kind: 'string', list: strings });
    kind.setValue('number');
    expect(tree.root.outputValue).toEqual({ kind: 'number', list: numbers });
  },
);
