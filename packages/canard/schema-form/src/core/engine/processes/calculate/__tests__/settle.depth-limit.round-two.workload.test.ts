import { describe, expect, it } from 'vitest';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { FieldNodeWriteKind, WriteOption } from '../../../foundations/types/value';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';

interface RecursiveValue {
  v: string;
  kids?: RecursiveValue[];
}
const nested = (depth: number): RecursiveValue => {
  let value: RecursiveValue = { v: 'leaf' };
  for (let depthIndex = 0; depthIndex < depth; depthIndex++) value = { v: String(depthIndex), kids: [value] };
  return value;
};
describe('round-2 schema-form 5: bounded recursive caller values', () => {
  it.each([300, 1000])(
    'reports the existing diagnostic at depth %s',
    (depth) => {
      const { root } = createTestTree({
        $defs: {
          n: {
            type: 'object',
            properties: {
              v: { type: 'string' },
              kids: { type: 'array', items: { $ref: '#/$defs/n' } },
            },
          },
        },
        $ref: '#/$defs/n',
      });
      expect(() =>
        writeFieldNode(
          root,
          nested(depth),
          FieldNodeWriteKind.Load,
          WriteOption.Overwrite,
        ),
      ).toThrow(
        expect.objectContaining({
          code: 'SCHEMA_FORM_ERROR.RECURSIVE_SHAPE_DIVERGED',
        }),
      );
    },
  );
});
