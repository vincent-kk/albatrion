import { describe, expect, it } from 'vitest';

import { FieldNodeState } from '@/schema-form/core/engine/foundations/types/state';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';

// filid:contract settle-derive-exit-policy
describe('derive baseline alongside exit policy', () => {
  it('SETTLE-004 exit-policy commit preserves the resetInteraction baseline', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        clear: { type: 'boolean' },
        f: { type: 'boolean' },
        g: {
          type: 'string',
          controls: {
            active: '../f',
            unsetOnInactive: '../f !== true',
          },
        },
        target: { type: 'string', controls: { resetInteraction: '../clear' } },
      },
    });
    loadFieldNodeAtMount(
      root,
      { clear: true, f: true, target: 'a' },
      WriteOption.Overwrite,
    );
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
