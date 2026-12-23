import { expect, it } from 'vitest';

import { mountPublicTree } from './fixtures/mountPublicTree';

it.each([
  ['insert', [undefined, undefined, undefined, undefined]],
  ['remove', [undefined, undefined]],
] as const)(
  'aligns inactive positions and discards replaced item sources after %s',
  (edit, listOutput) => {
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
    expect(tree.root.outputValue).toEqual({ kind: 'string', list: listOutput });
    kind.setValue('number');
    expect(tree.root.outputValue).toEqual({ kind: 'number', list: listOutput });
  },
);
