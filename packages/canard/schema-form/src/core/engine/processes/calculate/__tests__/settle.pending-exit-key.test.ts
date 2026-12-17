import { afterEach, describe, expect, it, vi } from 'vitest';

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

/** Source files whose pending-exit key building is counted. */
const KEY_SITES =
  /\/(childSelection\/(?:selectChildren|selectEntryStep)|compute\/primeHost)\.ts/;

/**
 * Count `JSON.stringify` calls whose nearest engine caller is selection or priming.
 * @returns Live counter read after the history; mocks restore after each case
 */
const countKeySiteEncodings = () => {
  const calls = { count: 0 };
  const stringify = JSON.stringify;
  vi.spyOn(JSON, 'stringify').mockImplementation((...args) => {
    const caller = new Error().stack
      ?.split('\n')
      .find((frame) => frame.includes('/src/') && !frame.includes('__tests__'));
    if (caller && KEY_SITES.test(caller)) calls.count++;
    return Reflect.apply(stringify, JSON, args);
  });
  return calls;
};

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

afterEach(() => {
  vi.restoreAllMocks();
});

// filid:contract settle-pending-exit-key
describe('pending-exit keys are built only while an exit is pending', () => {
  it('builds no key in selection or priming when a oneOf-20 form mounts', () => {
    const { root } = createTestTree(oneOfSchema(20));
    const encodings = countKeySiteEncodings();
    loadFieldNodeAtMount(root, { kind: 'kind_0' }, WriteOption.Overwrite);
    expect(encodings.count).toBe(0);
    expect(Object.keys(root.__childrenByName__ ?? {})).toEqual([
      'common',
      'kind',
      'payload_0_a',
      'payload_0_b',
      'payload_0_c',
    ]);
  });

  it('builds no key when a write reselects 60 inactive entries and nothing exits', () => {
    const { root } = createTestTree(oneOfSchema(20));
    loadFieldNodeAtMount(root, { kind: 'none_1' }, WriteOption.Overwrite);
    const common = root.__childrenByName__?.common;
    const encodings = countKeySiteEncodings();
    writeFieldNode(
      root.__childrenByName__!.kind,
      'none_2',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(encodings.count).toBe(0);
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
          controls: { active: '@.gate(../a)', unsetOnInactive: true },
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
    loadFieldNodeAtMount(root, { g: 'G' }, WriteOption.Overwrite);
    armed = true;
    expect(() =>
      writeFieldNode(
        root.__childrenByName__!.t,
        true,
        FieldNodeWriteKind.Input,
        WriteOption.Overwrite,
      ),
    ).toThrow('Gate evaluation failed');
    expect(root.__childrenByName__?.g).toBeUndefined();
    expect(root.__value__).toEqual({ t: true, a: 1 });
    expect(readRetainedSlotSource(root, '/g', 'string')).toBeUndefined();
  });
});
