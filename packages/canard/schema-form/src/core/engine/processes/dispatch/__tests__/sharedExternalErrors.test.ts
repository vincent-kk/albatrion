import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

const issue = { dataPath: '/a', message: 'X' };
const other = { dataPath: '/a', message: 'Y' };
const openPair = () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { a: { type: 'string' }, b: { type: 'string' } },
    },
  }) as FieldNode;
  return { root, a: root.find('/a')!, b: root.find('/b')! };
};

describe.each([
  { how: 'one by one', run: (_: FieldNode, steps: () => void) => steps() },
  { how: 'in one batch', run: (root: FieldNode, steps: () => void) => root.batch(steps) },
])('one error object given $how', ({ run }) => {
  it('to two fields stands once in the list of the form', () => {
    const { root, a, b } = openPair();
    run(root, () => {
      a.setExternalErrors([issue]);
      b.setExternalErrors([issue, other]);
    });
    expect(root.globalErrors).toEqual([issue, other]);
    expect([a.errors, b.errors]).toEqual([[issue], [issue, other]]);
    a.clearExternalErrors();
    expect(root.globalErrors).toEqual([issue, other]);
    b.clearExternalErrors();
    expect(root.globalErrors).toEqual([]);
  });

  it('twice to one field stands once in the list of the form', () => {
    const { root, a } = openPair();
    run(root, () => a.setExternalErrors([issue, issue]));
    expect(a.errors).toEqual([issue, issue]);
    expect(root.globalErrors).toEqual([issue]);
  });
});

it('two equal errors that are two objects both stand in the list of the form', () => {
  const { root, a, b } = openPair();
  root.batch(() => {
    a.setExternalErrors([issue]);
    b.setExternalErrors([{ ...issue }]);
  });
  expect(root.globalErrors).toEqual([issue, issue]);
});
