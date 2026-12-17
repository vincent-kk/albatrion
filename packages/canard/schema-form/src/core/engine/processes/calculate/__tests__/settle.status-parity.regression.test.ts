import { describe, expect, it } from 'vitest';

import { WriteOption } from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';

describe('settle status parity regressions', () => {
  it('SETTLE-029 gives same-shape loads the same status', () => {
    const schema = {
      type: 'object',
      properties: {
        a: { type: 'number', default: 1 },
        b: { type: 'number', controls: { active: '../a' } },
      },
    } as const;
    const first = createTestTree(schema).root;
    const second = createTestTree(schema).root;
    loadFieldNodeAtMount(first, { b: 5 }, WriteOption.Overwrite);
    loadFieldNodeAtMount(second, { a: 1, b: 5 }, WriteOption.Overwrite);
    expect(first.__childrenByName__?.b).toBeDefined();
    expect(second.__childrenByName__?.b).toBeDefined();
    expect(first.__outputValue__).toEqual({ a: 1, b: 5 });
    expect(first.__outputValue__).toEqual(second.__outputValue__);
    expect(first.runtime.diagnostics.status).toBe(
      second.runtime.diagnostics.status,
    );
    expect(first.runtime.diagnostics.status).toBe('stable');
  });
});
