import { expect, it } from 'vitest';

import { mountPublicTree } from './fixtures/mountPublicTree';

it.each(['constructor', '__proto__', 'toString'])(
  'admits a field when its condition reads the own value at /%s',
  (name) => {
    const tree = mountPublicTree(
      {
        type: 'object',
        properties: {
          [name]: { type: 'string' },
          matched: {
            type: 'boolean',
            default: true,
            controls: { active: `#/${name} === "own"` },
          },
        },
      },
      { [name]: 'own' },
    );
    expect(tree.root.outputValue).toEqual({ [name]: 'own', matched: true });
  },
);

it('reads the published array hole and ignores an inherited name in a condition', () => {
  const list = new Array<string>(2);
  list[1] = 'second';
  const tree = mountPublicTree(
    {
      type: 'object',
      properties: {
        list: { type: 'array', items: { type: 'string' } },
        matched: {
          type: 'boolean',
          default: true,
          controls: {
            active:
              '#/list/0 === undefined && #/list/1 === "second" && #/valueOf === undefined',
          },
        },
      },
    },
    { list },
  );
  expect(tree.root.outputValue).toEqual({
    list: [undefined, 'second'],
    matched: true,
  });
});
