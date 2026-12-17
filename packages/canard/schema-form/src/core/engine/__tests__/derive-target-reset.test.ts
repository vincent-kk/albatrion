import { describe, expect, it } from 'vitest';

import {
  settleFieldNodeMount as loadFieldNodeAtMount,
  settleFieldNodeFormReset as resetFieldNodeForm,
} from '../processes/calculate';
import { FieldNodeWriteKind, WriteOption } from '../foundations/types/value';
import { createTestTree } from './fixtures/createTestTree';
import { writeSettlementFixture as writeFieldNode } from './fixtures/writeSettlementFixture';

const schema = {
  type: 'object',
  properties: {
    count: { type: 'number' },
    doubled: { type: 'number', controls: { derived: '../count * 2' } },
    note: { type: 'string' },
  },
};

const mount = (value: object) => {
  const { root } = createTestTree(schema);
  loadFieldNodeAtMount(root, value, WriteOption.Overwrite);
  return root;
};

describe('derive rule baselines across a form reset', () => {
  it('preserves an explicitly supplied derived target on reset as on load', () => {
    const root = mount({ count: 1 });
    const doubled = root.__childrenByName__!.doubled;
    writeFieldNode(
      doubled,
      10,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__value__).toEqual({ count: 1, doubled: 10 });
    resetFieldNodeForm(root, { count: 1, doubled: 10 }, WriteOption.Overwrite);
    expect(root.__value__).toEqual(mount({ count: 1, doubled: 10 }).__value__);
    expect(root.__value__).toEqual({ count: 1, doubled: 10 });
  });

  it('keeps the rule edge-triggered after a form reset', () => {
    const root = mount({ count: 1 });
    resetFieldNodeForm(root, { count: 3 }, WriteOption.Overwrite);
    const { count, doubled, note } = root.__childrenByName__!;
    writeFieldNode(doubled, 7, FieldNodeWriteKind.Input, WriteOption.Overwrite);
    writeFieldNode(note, 'x', FieldNodeWriteKind.Input, WriteOption.Overwrite);
    expect(root.__value__).toEqual({ count: 3, doubled: 7, note: 'x' });
    writeFieldNode(count, 4, FieldNodeWriteKind.Input, WriteOption.Overwrite);
    expect(root.__value__).toEqual({ count: 4, doubled: 8, note: 'x' });
  });
});
