import { writeSettlementFixture as writeFieldNode } from '../../__tests__/fixtures/writeSettlementFixture';
import { describe, expect, it, vi } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/types/value';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import {
  settleFieldNodeMount as loadFieldNodeAtMount,
} from '../entries';
import {
  hasRetainedSlotOwnSource,
  readRetainedSlotSource,
} from './fixtures/readRetainedSlotSource';

describe('settled exit policy layers', () => {
  it('WRITE-031 node layer overrides the Form clear policy', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        secret: {
          type: 'string',
          controls: {
            active: '../flag',
            unsetOnInactive: false,
          },
        },
      },
    });
    root.runtime.unsetOnInactive = true;
    loadFieldNodeAtMount(
      root,
      { flag: true, secret: 'held' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(readRetainedSlotSource(root, '/secret', 'string')).toBe('held');
  });

  it('WRITE-031 fields layer clears a child when Form keeps it', () => {
    const { root } = createTestTree({
      type: 'object',
      controls: {
        fields: [{ targets: ['secret'], controls: { unsetOnInactive: true } }],
      },
      properties: {
        flag: { type: 'boolean' },
        secret: {
          type: 'string',
          controls: { active: '../flag' },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { flag: true, secret: 'held' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(hasRetainedSlotOwnSource(root, '/secret', 'string')).toBe(false);
  });

  it('WRITE-031 fragment layer clears its directly declared child', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
      },
      allOf: [
        {
          controls: { active: './flag', unsetOnInactive: true },
          properties: { secret: { type: 'string' } },
        },
      ],
    });
    loadFieldNodeAtMount(
      root,
      { flag: true, secret: 'held' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(hasRetainedSlotOwnSource(root, '/secret', 'string')).toBe(false);
  });

  it('WRITE-031 form layer clears when no closer declaration exists', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        secret: {
          type: 'string',
          controls: {
            active: '../flag',
          },
        },
      },
    });
    root.runtime.unsetOnInactive = true;
    loadFieldNodeAtMount(
      root,
      { flag: true, secret: 'held' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(hasRetainedSlotOwnSource(root, '/secret', 'string')).toBe(false);
  });

  it('WRITE-031 same-layer keep defeats another fields entry clear', () => {
    const { root } = createTestTree({
      type: 'object',
      controls: {
        fields: [
          { targets: ['secret'], controls: { unsetOnInactive: true } },
          { targets: ['secret'], controls: { unsetOnInactive: false } },
        ],
      },
      properties: {
        flag: { type: 'boolean' },
        secret: {
          type: 'string',
          controls: { active: '../flag' },
        },
      },
    });
    root.runtime.unsetOnInactive = true;
    loadFieldNodeAtMount(
      root,
      { flag: true, secret: 'held' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(readRetainedSlotSource(root, '/secret', 'string')).toBe('held');
  });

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
          controls: { active: './flag', unsetOnInactive: true },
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
      WriteOption.Overwrite,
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

  it('WRITE-033 fields subtree policy reaches exiting descendants', () => {
    const { root } = createTestTree({
      type: 'object',
      controls: {
        fields: [{ targets: ['branch'], controls: { unsetOnInactive: true } }],
      },
      properties: {
        flag: { type: 'boolean' },
        branch: {
          type: 'object',
          controls: { active: '../flag' },
          properties: {
            drop: { type: 'string' },
            keep: {
              type: 'string',
              controls: {
                unsetOnInactive: false,
              },
            },
          },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { flag: true, branch: { drop: 'D', keep: 'K' } },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(hasRetainedSlotOwnSource(root, '/branch/drop', 'string')).toBe(
      false,
    );
    expect(readRetainedSlotSource(root, '/branch/keep', 'string')).toBe('K');
  });

  it('WRITE-034 a departing fragment preserves sources of already inactive children', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
      },
      allOf: [
        {
          controls: { active: './flag', unsetOnInactive: true },
          properties: {
            branch: {
              type: 'object',
              properties: {
                show: { type: 'boolean' },
                drop: { type: 'string', controls: { active: '../show' } },
                keep: {
                  type: 'string',
                  controls: { active: '../show', unsetOnInactive: false },
                },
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
      WriteOption.Overwrite,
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

  it('WRITE-034 latent fields entry keep overrides a departing parent clear', () => {
    const { root } = createTestTree({
      type: 'object',
      controls: {
        fields: [{ targets: ['branch'], controls: { unsetOnInactive: true } }],
      },
      properties: {
        flag: { type: 'boolean' },
        branch: {
          type: 'object',
          controls: {
            active: '../flag',
            fields: [
              { targets: ['keep'], controls: { unsetOnInactive: false } },
            ],
          },
          properties: {
            show: { type: 'boolean' },
            keep: { type: 'string', controls: { active: '../show' } },
          },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { flag: true, branch: { show: true, keep: 'K' } },
      WriteOption.Overwrite,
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
    expect(readRetainedSlotSource(root, '/branch/keep', 'string')).toBe('K');
  });

  it('WRITE-038 previous commit expression ignores the exiting write', () => {
    const { root } = createTestTree({
      type: 'object',
      controls: {
        fields: [
          { targets: ['secret'], controls: { unsetOnInactive: './clear' } },
        ],
      },
      properties: {
        flag: { type: 'boolean' },
        clear: { type: 'boolean' },
        secret: {
          type: 'string',
          controls: { active: '../flag' },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { flag: true, clear: false, secret: 'held' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.clear,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(hasRetainedSlotOwnSource(root, '/secret', 'string')).toBe(false);
  });

  it('28C-05 throw keeps the committed value and degrades that commit', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        secret: {
          type: 'string',
          controls: {
            active: '../flag',
            unsetOnInactive: '@.explode()',
          },
        },
      },
    });
    const explode = vi.fn(() => {
      throw new Error('policy');
    });
    root.runtime.context = { explode };
    root.runtime.unsetOnInactive = true;
    expect(() =>
      loadFieldNodeAtMount(
        root,
        { flag: true, secret: 'held' },
        WriteOption.Overwrite,
      ),
    ).toThrow();
    expect(root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'expression',
      commit: 1,
    });
    const calls = explode.mock.calls.length;
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(explode).toHaveBeenCalledTimes(calls);
    expect(readRetainedSlotSource(root, '/secret', 'string')).toBe('held');
  });

  it('WRITE-038 removes an exited occurrence expression baseline after using it', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        secret: {
          type: 'string',
          controls: {
            active: '../flag',
            unsetOnInactive: '../flag',
          },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { flag: true, secret: 'held' },
      WriteOption.Overwrite,
    );
    expect(
      [...(root.runtime.committedRuleValues?.keys() ?? [])].some((key) =>
        key.startsWith('["/secret",'),
      ),
    ).toBe(true);
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(
      [...(root.runtime.committedRuleValues?.keys() ?? [])].some((key) =>
        key.startsWith('["/secret",'),
      ),
    ).toBe(false);
    expect(hasRetainedSlotOwnSource(root, '/secret', 'string')).toBe(false);
  });

  it('WRITE-039 visible preserved leaves a hidden value in shape', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        hidden: {
          type: 'string',
          controls: {
            visible: false,
            unsetOnInactive: true,
          },
        },
      },
    });
    loadFieldNodeAtMount(root, { hidden: 'held' }, WriteOption.Overwrite);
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
            unsetOnInactive: true,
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
      WriteOption.Overwrite,
    );
    const calls = read.mock.calls.length;
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(read).toHaveBeenCalledTimes(calls);
    expect(hasRetainedSlotOwnSource(root, '/secret', 'string')).toBe(false);
  });
});
