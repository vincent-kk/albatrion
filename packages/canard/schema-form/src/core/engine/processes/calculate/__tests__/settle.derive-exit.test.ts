import { describe, expect, it } from 'vitest';

import { FieldNodeState } from '@/schema-form/core/engine/foundations/types/state';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';

// filid:contract settle-derive-exit-policy
describe('derive baseline alongside an exit', () => {
  it('SETTLE-004 a later commit preserves the resetInteraction baseline', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        clear: { type: 'boolean' },
        f: { type: 'boolean' },
        g: {
          type: 'string',
          controls: { active: '../f' },
        },
        target: { type: 'string', controls: { resetInteraction: '../clear' } },
      },
    });
    loadFieldNodeAtMount(root, { clear: true, f: true, target: 'a' });
    const target = root.__childrenByName__!.target;
    target.__state__ = {
      [FieldNodeState.Edited]: true,
      [FieldNodeState.Touched]: true,
    };
    writeFieldNode(
      target,
      'b',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(target.source).toBe('b');
    expect(target.__state__[FieldNodeState.Edited]).toBe(true);
  });
});
