import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';
import { describe, expect, it, vi } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import {
  settleFieldNodeMount as loadFieldNodeAtMount,
} from '../processes/translate';
import {
  hasRetainedSlotOwnSource,
  readRetainedSlotSource,
} from './fixtures/readRetainedSlotSource';

describe('settled exits across declaration layers', () => {

  it('WRITE-032 turning off a fragment keeps the departing child source under a live host', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        addr: {
          type: 'object',
          properties: {
            city: { type: 'string' },
          },
        },
      },
      allOf: [
        {
          controls: { active: './flag' },
          properties: {
            addr: {
              type: 'object',
              properties: {
                zip: { type: 'string' },
              },
            },
          },
        },
      ],
    });
    loadFieldNodeAtMount(
      root,
      { flag: true, addr: { city: 'C', zip: 'Z', extra: 'E' } },
    );
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(
      root.__childrenByName__?.addr?.__childrenByName__?.city?.source,
    ).toBe('C');
    expect(hasRetainedSlotOwnSource(root, '/addr/zip', 'string')).toBe(true);
    expect(root.__childrenByName__?.addr?.extras).toEqual({ extra: 'E' });
  });

  it('WRITE-034 a departing fragment preserves sources of already inactive children', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
      },
      allOf: [
        {
          controls: { active: './flag' },
          properties: {
            branch: {
              type: 'object',
              properties: {
                show: { type: 'boolean' },
                drop: { type: 'string', controls: { active: '../show' } },
                keep: { type: 'string', controls: { active: '../show' } },
              },
            },
          },
        },
      ],
    });
    loadFieldNodeAtMount(
      root,
      {
        flag: true,
        branch: {
          show: true,
          drop: 'D',
          keep: 'K',
        },
      },
    );
    writeFieldNode(
      root.__childrenByName__!.branch.__childrenByName__!.show,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(hasRetainedSlotOwnSource(root, '/branch/drop', 'string')).toBe(true);
    expect(readRetainedSlotSource(root, '/branch/keep', 'string')).toBe('K');
  });

  it('WRITE-039 visible preserved leaves a hidden value in shape', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        hidden: {
          type: 'string',
          controls: { visible: false },
        },
      },
    });
    loadFieldNodeAtMount(root, { hidden: 'held' });
    expect(root.__childrenByName__?.hidden?.isVisible).toBe(false);
    expect(root.__childrenByName__?.hidden?.source).toBe('held');
  });

  it('FRAGMENT-050 exit not edge evaluates no departing fragment value rule', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
      },
      allOf: [
        {
          controls: {
            active: './flag',
            derived: '@.read()',
          },
          properties: { secret: { type: 'string' } },
        },
      ],
    });
    const read = vi.fn(() => undefined);
    root.runtime.context = { read };
    loadFieldNodeAtMount(
      root,
      { flag: true, secret: 'held' },
    );
    const calls = read.mock.calls.length;
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(read).toHaveBeenCalledTimes(calls);
    expect(hasRetainedSlotOwnSource(root, '/secret', 'string')).toBe(true);
  });
});
