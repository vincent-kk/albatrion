import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';
import { createTestTree } from '../../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture as writeFieldNode } from '../../../../__tests__/fixtures/writeSettlementFixture';

/** Mount a fresh tree and load `input` through the settlement entries. */
export const loadGeneric = (
  schema: BlueprintSchema,
  input?: unknown,
  option = WriteOption.Overwrite,
) => {
  const { root } = createTestTree(schema);
  writeFieldNode(root, input, FieldNodeWriteKind.Load, option);
  return root;
};

/** Supply one explicit child and leave both default layers absent from D. */
export const itemSchema: BlueprintSchema = {
  type: 'object',
  properties: {
    value: { type: 'number', default: -1 },
    label: { type: 'string', default: 'item' },
    priority: {
      type: 'string',
      default: 'schema',
      controls: { default: 'control' },
    },
  },
};
