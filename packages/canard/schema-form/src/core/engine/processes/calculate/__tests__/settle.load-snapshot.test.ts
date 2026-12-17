import { describe, expect, it } from 'vitest';

import { WriteOption } from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import {
  settleFieldNodeMount as loadFieldNodeAtMount,
  settleFieldNodeSubtreeReset as resetFieldNodeSubtree,
} from '../processes/translate';
import { readFieldNodeDefaultValue } from '../processes/reflect';

describe('settle load snapshot', () => {
  it('WRITE-085 preserves the root default snapshot on an equal subtree reset', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        left: { type: 'object', properties: { a: { type: 'string' } } },
        right: { type: 'string' },
      },
    });
    loadFieldNodeAtMount(
      root,
      { left: { a: 'A' }, right: 'R' },
      WriteOption.Overwrite,
    );
    const defaultValue = readFieldNodeDefaultValue(root);
    const snapshot = root.runtime.loadSnapshot;
    resetFieldNodeSubtree(root.__childrenByName__!.left, WriteOption.Overwrite);
    expect(root.runtime.loadSnapshot).toBe(snapshot);
    expect(readFieldNodeDefaultValue(root)).toBe(defaultValue);
  });
});
