import { describe, expect, it } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';

// filid:contract settle-state-keys
describe('settled controls', () => {

  it('state keys visit no fragment children for an unrelated leaf write', () => {
    const allOf = Array.from({ length: 64 }, (_, index) => ({
      controls: { visible: true },
      properties: { [`fragment${index}`]: { type: 'string' as const } },
    }));
    const { root } = createTestTree({
      type: 'object',
      properties: {
        unrelated: { type: 'string' },
      },
      allOf,
    });
    loadFieldNodeAtMount(
      root,
      {
        unrelated: 'a',
        ...Object.fromEntries(
          allOf.map((_, index) => [`fragment${index}`, 'value']),
        ),
      },
      WriteOption.Overwrite,
    );
    let publishedChildren = 0;
    for (let index = 0; index < allOf.length; index += 1) {
      const child = root.__childrenByName__?.[`fragment${index}`];
      expect(child).toBeDefined();
      let visible = child!.isVisible;
      Object.defineProperty(child, 'visible', {
        configurable: true,
        get: () => visible,
        set: (value: boolean) => {
          publishedChildren += 1;
          visible = value;
        },
      });
    }
    writeFieldNode(
      root.__childrenByName__!.unrelated,
      'b',
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(publishedChildren).toBe(0);
  });
});
