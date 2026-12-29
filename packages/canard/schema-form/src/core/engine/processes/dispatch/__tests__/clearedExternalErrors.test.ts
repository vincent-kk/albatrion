import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { ArrayNode, FieldNode } from '@/schema-form/core/surface';

/** A list whose row 7 holds an error and has moved behind a new row, so that the error still names the first place. */
const moveRow = () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { rows: { type: 'array', items: { type: 'number' } } },
    },
    defaultValue: { rows: [7] },
  }) as FieldNode;
  const moved = root.find('/rows/0')!;
  const issue = { dataPath: '/rows/0', message: 'Seven' };
  moved.setExternalErrors([issue]);
  (root.find('/rows') as ArrayNode).insert(0, 3);
  return { root, moved, issue, fresh: root.find('/rows/0')! };
};

describe.each([
  { call: 'setExternalErrors([])', clear: (node: FieldNode) => node.setExternalErrors([]) },
  { call: 'clearExternalErrors()', clear: (node: FieldNode) => node.clearExternalErrors() },
])('$call', ({ clear }) => {
  it('leaves the error of another field that names the address of the node', () => {
    const { root, moved, issue, fresh } = moveRow();
    clear(fresh);
    expect(moved.errors).toEqual([issue]);
    expect(root.globalErrors).toEqual([issue]);
  });

  it('removes the error the node holds, whatever address it names', () => {
    const { root, moved, fresh } = moveRow();
    clear(moved);
    expect(moved.errors).toEqual([]);
    expect(fresh.errors).toEqual([]);
    expect(root.globalErrors).toEqual([]);
  });

  it('leaves an error the form holds for the address of the node', () => {
    const { root, fresh } = moveRow();
    const held = { dataPath: '/rows/0', message: 'Held by the form' };
    root.setExternalErrors([held]);
    fresh.setExternalErrors([{ dataPath: '/rows/0', message: 'Own' }]);
    clear(fresh);
    expect(root.globalErrors).toEqual([held]);
  });
});

describe('one error object that two rows hold', () => {
  it.each([
    { how: 'setExternalErrors([])', release: (node: FieldNode) => node.setExternalErrors([]), left: [] },
    { how: 'clearExternalErrors()', release: (node: FieldNode) => node.clearExternalErrors(), left: [] },
    {
      how: 'another error',
      release: (node: FieldNode) => node.setExternalErrors([{ dataPath: '/rows/0', message: 'Other' }]),
      left: ['Other'],
    },
    {
      how: 'the removal of its row',
      release: (node: FieldNode) => (node.parentNode as ArrayNode).remove(0),
      left: [],
    },
  ])('stays in the list of the form once when one row lets it go by $how', ({ release, left }) => {
    const { root, moved, issue, fresh } = moveRow();
    fresh.setExternalErrors([issue]);
    expect(root.globalErrors).toEqual([issue]);
    release(fresh);
    expect(moved.errors).toEqual([issue]);
    expect(root.globalErrors.map(({ message }) => message)).toEqual(['Seven', ...left]);
    moved.clearExternalErrors();
    expect(root.globalErrors.map(({ message }) => message)).toEqual(left);
  });
});

it.each([
  { how: 'cleared', release: (node: FieldNode) => node.clearExternalErrors(), left: [] },
  {
    how: 'replaced',
    release: (node: FieldNode) => node.setExternalErrors([{ dataPath: '/rows/0', message: 'Other' }]),
    left: ['Other'],
  },
])('an error given to the form and a field goes when it is $how in the same batch', ({ release, left }) => {
  const { root, moved, issue } = moveRow();
  root.clearExternalErrors();
  moved.clearExternalErrors();
  root.batch(() => {
    root.setExternalErrors([issue]);
    moved.setExternalErrors([issue]);
    release(moved);
  });
  expect(root.globalErrors.map(({ message }) => message)).toEqual(left);
});
