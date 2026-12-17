import { describe, expect, it, vi } from 'vitest';

import { FieldNodeState } from '@/schema-form/core/engine/foundations/types/state';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';

describe('settled value rule layers', () => {
  it('CONTROLS-073 fields derived reaches each addressed target', () => {
    const { root } = createTestTree({
      type: 'object',
      controls: {
        fields: [{ targets: ['a', 'b'], controls: { derived: './source' } }],
      },
      properties: {
        source: { type: 'string' },
        a: { type: 'string' },
        b: { type: 'string' },
      },
    });
    loadFieldNodeAtMount(root, { source: 'first' }, WriteOption.Overwrite);
    expect([
      root.__childrenByName__?.a?.source,
      root.__childrenByName__?.b?.source,
    ]).toEqual(['first', 'first']);
    writeFieldNode(
      root.__childrenByName__!['source'],
      'second',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect([
      root.__childrenByName__?.a?.source,
      root.__childrenByName__?.b?.source,
    ]).toEqual(['second', 'second']);
  });

  it('CONTROLS-077 fragment derived reaches direct children only', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        source: { type: 'string' },
        outside: { type: 'string' },
      },
      allOf: [
        {
          controls: { derived: './source' },
          properties: {
            inside: { type: 'string' },
          },
        },
      ],
    });
    loadFieldNodeAtMount(
      root,
      { source: 'from-source' },
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.inside?.source).toBe('from-source');
    expect(root.__childrenByName__?.outside?.source).toBeUndefined();
  });

  it('CONTROLS-073 fields derived evaluates once per target', () => {
    const { root } = createTestTree({
      type: 'object',
      controls: {
        fields: [{ targets: ['a', 'b'], controls: { derived: '@.derive()' } }],
      },
      properties: { a: { type: 'string' }, b: { type: 'string' } },
    });
    const derive = vi.fn(() => 'shared');
    root.runtime.context = { derive };
    loadFieldNodeAtMount(root, {}, WriteOption.Overwrite);
    expect(derive).toHaveBeenCalledTimes(2);
    expect([
      root.__childrenByName__?.a?.source,
      root.__childrenByName__?.b?.source,
    ]).toEqual(['shared', 'shared']);
  });

  it('CONTROLS-073 fields resetInteraction evaluates once per target', () => {
    const { root } = createTestTree({
      type: 'object',
      controls: {
        fields: [
          {
            targets: ['a', 'b'],
            controls: { resetInteraction: './trigger && @.reset()' },
          },
        ],
      },
      properties: {
        trigger: { type: 'boolean' },
        a: { type: 'string' },
        b: { type: 'string' },
      },
    });
    const reset = vi.fn(() => true);
    root.runtime.context = { reset };
    loadFieldNodeAtMount(
      root,
      { trigger: false, a: 'A', b: 'B' },
      WriteOption.Overwrite,
    );
    root.__childrenByName__!.a.__state__ = {
      [FieldNodeState.Edited]: true,
      [FieldNodeState.Touched]: true,
    };
    root.__childrenByName__!.b.__state__ = {
      [FieldNodeState.Edited]: true,
      [FieldNodeState.Touched]: true,
    };
    writeFieldNode(
      root.__childrenByName__!.trigger,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(reset).toHaveBeenCalledTimes(2);
    expect(root.__childrenByName__?.a?.__state__[FieldNodeState.Edited]).toBe(
      false,
    );
    expect(root.__childrenByName__?.a?.__state__[FieldNodeState.Touched]).toBe(
      false,
    );
    expect(root.__childrenByName__?.b?.__state__[FieldNodeState.Edited]).toBe(
      false,
    );
    expect(root.__childrenByName__?.b?.__state__[FieldNodeState.Touched]).toBe(
      false,
    );
  });
});
