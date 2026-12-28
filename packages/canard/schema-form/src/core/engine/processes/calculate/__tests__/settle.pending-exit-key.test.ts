import { describe, expect, it } from 'vitest';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';
import { readRetainedSlotSource } from './fixtures/readRetainedSlotSource';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';

/**
 * Build the benchmark oneOf shape: `count` gated branches with three fields each.
 * @param count - Number of oneOf branches; all but the selected one stay inactive
 * @returns Schema whose branch `index` is active while `/kind` is `kind_<index>`
 */
const oneOfSchema = (count: number): BlueprintSchema => ({
  type: 'object',
  properties: {
    common: { type: 'string', default: 'shared' },
    kind: { type: 'string' },
  },
  oneOf: Array.from({ length: count }, (_, index) => ({
    controls: { active: `./kind === 'kind_${index}'` },
    properties: {
      [`payload_${index}_a`]: { type: 'string', default: `a_${index}` },
      [`payload_${index}_b`]: { type: 'number', default: index },
      [`payload_${index}_c`]: { type: 'boolean', default: index % 2 === 0 },
    },
  })),
});

// filid:contract settle-pending-exit-key
describe('pending-exit keys are built only while an exit is pending', () => {
  it('shows only the fields of the selected branch when a oneOf-20 form mounts', () => {
    const { root } = createTestTree(oneOfSchema(20));
    loadFieldNodeAtMount(root, { kind: 'kind_0' });
    expect(Object.keys(root.__childrenByName__ ?? {})).toEqual([
      'common',
      'kind',
      'payload_0_a',
      'payload_0_b',
      'payload_0_c',
    ]);
  });

  it('keeps the live field and its value when a write selects none of 60 inactive fields', () => {
    const { root } = createTestTree(oneOfSchema(20));
    loadFieldNodeAtMount(root, { kind: 'none_1' });
    const common = root.__childrenByName__?.common;
    writeFieldNode(
      root.__childrenByName__!.kind,
      'none_2',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.common === common).toBe(true);
    expect(root.__value__).toEqual({ common: 'shared', kind: 'none_2' });
  });

  it('marks an exit pending since an earlier wheel when its gate throws in a later wheel', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        t: { type: 'boolean' },
        a: {
          type: 'number',
          default: 1,
          controls: { active: '../t === true' },
        },
        g: {
          type: 'string',
          controls: { active: '@.gate(../a)' },
        },
      },
    });
    let armed = false;
    root.runtime.context = {
      gate: (a: unknown) => {
        if (a === undefined) return !armed;
        throw new Error('gate');
      },
    };
    loadFieldNodeAtMount(root, { g: 'G' });
    armed = true;
    expect(() =>
      writeFieldNode(
        root.__childrenByName__!.t,
        true,
        FieldNodeWriteKind.Input,
        WriteOption.Overwrite,
      ),
    ).toThrow('Active expression failed at #/properties/g/controls/active');
    expect(root.__childrenByName__?.g).toBeUndefined();
    expect(root.__value__).toEqual({ t: true, a: 1 });
    expect(readRetainedSlotSource(root, '/g', 'string')).toBe('G');
  });
});
