import { expect, it } from 'vitest';

import { writeSettlementFixture as writeFieldNode } from '../../../settle/__tests__/fixtures/writeSettlementFixture';

import { FieldNodeWriteKind, WriteOption } from '../../../types/value';
import { createTestTree } from '../../fixtures/createTestTree';

it('narrows overlapping type lists and reports disjoint active declarations after committing', () => {
  const { root } = createTestTree({
    type: 'object',
    properties: {
      first: { type: 'boolean' },
      second: { type: 'boolean' },
      value: { type: ['string', 'number', 'boolean'] },
    },
    allOf: [
      {
        controls: { active: './first' },
        properties: { value: { type: ['number', 'string'] } },
      },
      {
        controls: { active: './second' },
        properties: { value: { type: ['boolean', 'number'] } },
      },
      {
        controls: { active: './first && !./second' },
        properties: { value: { type: 'boolean' } },
      },
    ],
  });
  writeFieldNode(
    root,
    { first: true, second: true, value: '3' },
    FieldNodeWriteKind.CallerReplace,
    WriteOption.Overwrite,
  );
  expect(root.__childrenByName__?.value?.__schema__).toMatchObject({
    schema: { type: ['number'] },
    hasTypeConflict: false,
  });
  expect(() =>
    writeFieldNode(
      root,
      { first: true, second: false, value: 4 },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    ),
  ).toThrow('Active declarations conflict');
  expect(root.__childrenByName__?.value?.__schema__).toMatchObject({
    schema: { type: ['string', 'number', 'boolean'] },
    hasTypeConflict: true,
  });
  expect(root.__childrenByName__?.value?.source).toBe(4);
  expect(root.runtime.diagnostics).toMatchObject({
    status: 'degraded',
    cause: 'sharedConflict',
  });
});
