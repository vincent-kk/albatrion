import { describe, expect, it, vi } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import { mountFieldNode } from '@/schema-form/core/surface';
import { FormWarningCode } from '@/schema-form/errors';

describe('missing validator', () => {
  it('ERROR-146 ERROR-153 disables an if fragment and warns once at mount', () => {
    const schema = {
      type: 'object',
      properties: { enabled: { type: 'boolean' } },
      if: { properties: { enabled: { const: true } }, required: ['enabled'] },
      then: { properties: { guarded: { type: 'string' } } },
    };
    const report = vi.fn();
    const { root } = makeFieldNodeTree(schema, {
      validator: undefined,
      errorReporter: { report, hasConsumer: () => true },
    });
    mountFieldNode(root);
    expect(
      report.mock.calls.filter(
        ([record]) =>
          record.code === FormWarningCode.ConditionalSchemaWithoutValidator,
      ),
    ).toHaveLength(1);
    root.setValue({ enabled: true, guarded: 'hidden' });
    expect(root.find('/guarded')).toBeNull();
    root.setValue({ enabled: false });
    expect(
      report.mock.calls.filter(
        ([record]) =>
          record.code === FormWarningCode.ConditionalSchemaWithoutValidator,
      ),
    ).toHaveLength(1);
  });
});
