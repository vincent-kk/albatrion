import { expect, it } from 'vitest';

import { mountPublicTree } from './fixtures/mountPublicTree';

it.each([
  ['insert', [undefined, 11, 22, 33]],
  ['remove', [22, 33]],
] as const)(
  'moves the sources of inactive positions and reads them under each item type after %s',
  (edit, sources) => {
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
    expect(tree.root.outputValue).toEqual({
      kind: 'string',
      list: sources.map((source) => source && String(source)),
    });
    kind.setValue('number');
    expect(tree.root.outputValue).toEqual({ kind: 'number', list: sources });
  },
);
