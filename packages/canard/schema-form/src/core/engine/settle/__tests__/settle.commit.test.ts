import { afterEach, describe, expect, it, vi } from 'vitest';

import { FieldNodeEventType } from '@/schema-form/core/engine/record';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/types/value';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { settleFieldNodeMount } from '../entries';
import { loadFieldNodeAtMount } from '../loadFieldNodeAtMount/loadFieldNodeAtMount';
import * as slotValues from '../utils/slots/collectHostSlotValues';
import { writeFieldNode } from '../utils/write/writeFieldNode';
import { readInactiveValuesAt } from './fixtures/readInactiveValuesAt';
import { hasRetainedSlotOwnSource } from './fixtures/readRetainedSlotSource';
import { writeSettlementFixture } from './fixtures/writeSettlementFixture';

// filid:contract settle-write-commit
describe('settle commit', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });
  it('VALUE-037 reports an out-of-list mount default as a fill', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        value: { type: ['string', 'boolean'], default: 0 },
      },
    });
    settleFieldNodeMount(root, {}, WriteOption.Overwrite);
    expect(root.__childrenByName__?.value?.source).toBe(0);
    expect(root.runtime.misfitRecords).toEqual([
      expect.objectContaining({
        path: '/value',
        reason: 'ambiguous',
        source: 'fill',
      }),
    ]);
  });

  it('VALUE-037 reports a directly loaded out-of-list value as load', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        value: { type: ['string', 'boolean'], default: 1 },
      },
    });
    settleFieldNodeMount(root, { value: 0 }, WriteOption.Overwrite);
    expect(root.__childrenByName__?.value?.source).toBe(0);
    expect(root.runtime.misfitRecords).toEqual([
      expect.objectContaining({
        path: '/value',
        reason: 'ambiguous',
        source: 'load',
      }),
    ]);
  });

  it('SETTLE-042 and 18C-39 serialization preserve preferred, declared, and extra key order', () => {
    const { root } = createTestTree({
      type: 'object',
      options: { propertyOrder: ['z', 'a'] },
      properties: {
        a: { type: 'string' },
        b: { type: 'string' },
        z: { type: 'string' },
      },
    });
    writeSettlementFixture(
      root,
      { x: 1, b: 'B', a: 'A', z: 'Z' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(Object.keys(root.__outputValue__!)).toEqual(['z', 'a', 'b', 'x']);
    expect(JSON.stringify(root.__outputValue__)).toBe(
      '{"z":"Z","a":"A","b":"B","x":1}',
    );
  });

  it('SETTLE-042 restores declared order after a consumer edits a value snapshot', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        a: { type: 'string' },
        b: { type: 'string' },
      },
    });
    writeSettlementFixture(
      root,
      { a: 'A', b: 'B' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    if (root.__value__ === null || typeof root.__value__ !== 'object')
      throw new Error('Expected an object snapshot');
    Reflect.deleteProperty(root.__value__, 'a');
    Reflect.set(root.__value__, 'a', 'edited');
    Reflect.set(root.__value__, 'ghost', true);
    writeSettlementFixture(
      root.__childrenByName__!.a,
      'A2',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(Object.keys(root.__value__!)).toEqual(['a', 'b']);
    expect(root.__value__).toEqual({ a: 'A2', b: 'B' });
  });

  it('SETTLE-042 recomputes inherited option overlays when a fragment gate changes', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        a: { type: 'string' },
        b: { type: 'string' },
      },
      allOf: [
        {
          controls: { active: './flag' },
          options: { propertyOrder: ['b', 'a'] },
        },
      ],
    });
    writeSettlementFixture(
      root,
      { flag: false, a: 'A', b: 'B' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(Object.keys(root.__outputValue__!)).toEqual(['flag', 'a', 'b']);
    writeSettlementFixture(
      root.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(Object.keys(root.__outputValue__!)).toEqual(['b', 'a', 'flag']);
  });

  it('VALUE-034 keeps an empty root object but omits a nested empty host', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        hidden: { type: 'object' },
        kept: { type: 'object', options: { omitEmpty: false } },
      },
    });
    writeSettlementFixture(
      root,
      { hidden: {}, kept: {} },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__outputValue__).toEqual({ kept: {} });
    const empty = createTestTree({ type: 'object' }).root;
    writeSettlementFixture(
      empty,
      {},
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(empty.__outputValue__).toEqual({});
  });

  it('VALUE-032 ignores an inherited constructor during new-child marking', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        constructor: { type: 'string' },
      },
    });
    writeSettlementFixture(
      root,
      {},
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(
      root.children?.find((child) => child.name === 'constructor')?.source,
    ).toBeUndefined();
    writeSettlementFixture(
      root,
      { constructor: 'own' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(
      root.children?.find((child) => child.name === 'constructor')?.source,
    ).toBe('own');
  });

  it('VALUE-037 lights and clears a mismatch and resends after it relights', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        amount: { type: 'number' },
      },
    });
    writeSettlementFixture(
      root,
      { amount: 'bad' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect([...root.runtime.misfitPaths]).toEqual(['/amount']);
    expect(root.runtime.misfitRecords).toEqual([
      expect.objectContaining({
        level: 'warning',
        path: '/amount',
        expected: expect.objectContaining({
          schemaType: 'number',
          effective: 'number',
        }),
        received: 'string',
        reason: 'unconvertible',
        source: 'callerReplace',
      }),
    ]);
    writeSettlementFixture(
      root.__childrenByName__!.amount,
      2,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.runtime.misfitPaths.size).toBe(0);
    writeSettlementFixture(
      root.__childrenByName__!.amount,
      'bad',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.runtime.misfitRecords).toHaveLength(1);
    expect(root.runtime.misfitsMemo?.get('')?.paths).toEqual(['/amount']);
  });

  it('VALUE-037 reports a gate-only narrowing with source gate', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        value: { type: ['number', 'string'] },
      },
      if: { properties: { enabled: { const: true } }, required: ['enabled'] },
      then: { properties: { value: { type: 'string' } } },
    });
    writeSettlementFixture(
      root,
      { enabled: false, value: 7 },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.runtime.misfitPaths.size).toBe(0);
    writeSettlementFixture(
      root.__childrenByName__!.enabled,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__!.value.__schema__.schema).toMatchObject({
      type: ['string'],
    });
    expect(root.__childrenByName__!.value.source).toBe(7);
    expect(
      root.__childrenByName__!.value.__revisionLedger__[
        FieldNodeEventType.UpdateJsonSchema
      ],
    ).toBe(1);
    expect([...root.runtime.misfitPaths]).toEqual(['/value']);
    expect(root.runtime.misfitRecords?.[0]).toMatchObject({
      path: '/value',
      source: 'gate',
      expected: { effective: ['string'] },
    });
  });

  it('VALUE-037 records every admissible scalar conversion as ambiguous candidates', () => {
    const { root } = createTestTree({ type: ['string', 'boolean'] });
    writeSettlementFixture(
      root,
      1,
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.runtime.misfitRecords?.[0]).toMatchObject({
      path: '',
      reason: 'ambiguous',
      candidates: ['string', 'boolean'],
    });
  });

  it('EVENT-071 records changed descendants outside the caller target', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        a: { type: 'string' },
        b: { type: 'string' },
      },
    });
    writeSettlementFixture(
      root,
      { a: 'old', b: 'same' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    writeSettlementFixture(
      root,
      { a: 'new', b: 'same' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect([...root.runtime.refreshTargets!]).toEqual(['/a']);
    expect(root.runtime.commitNumber).toBe(2);
    const revision = root.__childrenByName__!.a.__revisionLedger__;
    writeSettlementFixture(
      root,
      root.__outputValue__,
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.runtime.refreshTargets?.size).toBe(0);
    expect(root.__childrenByName__!.a.__revisionLedger__).toBe(revision);
  });

  it('EVENT-071 refreshes a caller-written leaf and excludes only the input-origin leaf', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        a: { type: 'string' },
      },
    });
    writeSettlementFixture(
      root,
      { a: 'old' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    writeSettlementFixture(
      root.__childrenByName__!.a,
      'caller',
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect([...root.runtime.refreshTargets!]).toEqual(['/a']);
    writeSettlementFixture(
      root.__childrenByName__!.a,
      'typed',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.runtime.refreshTargets?.size).toBe(0);
  });

  it('WRITE-087 memoizes frozen inactive values after a gate leaves', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        secret: { type: 'string', controls: { active: '../flag' } },
      },
    });
    writeSettlementFixture(
      root,
      { flag: true, secret: 'held' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    writeSettlementFixture(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(readInactiveValuesAt(root, '')).toEqual([
      { path: '/secret', value: 'held' },
    ]);
    expect(Object.isFrozen(readInactiveValuesAt(root, ''))).toBe(true);
  });

  it('WRITE-087 retains the source of an initially inactive declared child', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        secret: { type: 'string', controls: { active: '../flag' } },
      },
    });
    writeSettlementFixture(
      root,
      { flag: false, secret: 'latent' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.secret).toBeUndefined();
    expect(readInactiveValuesAt(root, '')).toEqual([
      { path: '/secret', value: 'latent' },
    ]);
  });

  it('WRITE-087 lists detached object leaves without duplicating their host', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        group: {
          type: 'object',
          controls: { active: '../flag' },
          properties: {
            leaf: { type: 'string' },
            other: { type: 'string' },
          },
        },
      },
    });
    settleFieldNodeMount(
      root,
      {
        flag: true,
        group: {
          leaf: 'L',
          other: 'O',
        },
      },
      WriteOption.Overwrite,
    );
    writeSettlementFixture(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(readInactiveValuesAt(root, '')).toEqual([
      { path: '/group/leaf', value: 'L' },
      { path: '/group/other', value: 'O' },
    ]);
  });

  it('WRITE-087 enumerates the same latent leaves after load or exit', () => {
    const schema = {
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        group: {
          type: 'object',
          controls: { active: '../flag' },
          properties: {
            leaf: { type: 'string' },
            deep: { type: 'object', properties: { x: { type: 'number' } } },
          },
        },
      },
    } as const;
    const source = { flag: false, group: { leaf: 'a', deep: { x: 1 } } };
    const initial = createTestTree(schema).root;
    settleFieldNodeMount(initial, source, WriteOption.Overwrite);
    const exited = createTestTree(schema).root;
    settleFieldNodeMount(
      exited,
      { ...source, flag: true },
      WriteOption.Overwrite,
    );
    writeSettlementFixture(
      exited.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    const expected = [
      { path: '/group/leaf', value: 'a' },
      { path: '/group/deep/x', value: 1 },
    ];
    expect(readInactiveValuesAt(initial, '')).toEqual(expected);
    expect(readInactiveValuesAt(exited, '')).toEqual(expected);
    writeSettlementFixture(
      initial.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(
      initial.__childrenByName__?.group?.__childrenByName__?.leaf?.source,
    ).toBe('a');
    expect(
      initial.__childrenByName__?.group?.__childrenByName__?.deep
        ?.__childrenByName__?.x?.source,
    ).toBe(1);
  });

  it('26C-13 enumerates latent leaves under a path live as another kind', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        kind: { type: 'string' },
      },
      allOf: [
        {
          properties: {
            group: {
              type: 'object',
              controls: { active: '../kind === "a"' },
              properties: { leaf: { type: 'string' } },
            },
          },
        },
        {
          properties: {
            group: { type: 'string', controls: { active: '../kind === "b"' } },
          },
        },
      ],
    });
    settleFieldNodeMount(
      root,
      { kind: 'a', group: { leaf: 'kept' } },
      WriteOption.Overwrite,
    );
    writeSettlementFixture(
      root.__childrenByName__!.kind,
      'b',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.group?.blueprintNode.kind).toBe('string');
    expect(hasRetainedSlotOwnSource(root, '/group', 'object')).toBe(false);
    expect(readInactiveValuesAt(root, '')).toEqual([
      { path: '/group/leaf', value: 'kept' },
    ]);
    writeSettlementFixture(
      root.__childrenByName__!.kind,
      'a',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(
      root.__childrenByName__?.group?.__childrenByName__?.leaf?.source,
    ).toBe('kept');
  });

  it('26C-13 enumerates one entry for a same-name field under an inactive host', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        group: {
          type: 'object',
          controls: { active: '../flag' },
          allOf: [
            {
              properties: {
                field: { type: 'string', controls: { active: '../sel === 1' } },
              },
            },
            {
              properties: {
                field: { type: 'number', controls: { active: '../sel === 2' } },
              },
            },
          ],
          properties: { sel: { type: 'number' } },
        },
      },
    });
    settleFieldNodeMount(
      root,
      { flag: false, group: { sel: 1, field: 'test' } },
      WriteOption.Overwrite,
    );
    const entries = readInactiveValuesAt(root, '')?.filter(
      (entry) => entry.path === '/group/field',
    );
    expect(entries).toEqual([{ path: '/group/field', value: 'test' }]);
  });

  it('26C-13 enumerates one entry for explicit latents of two kinds at a path', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        kind: { type: 'string' },
      },
      allOf: [
        {
          properties: {
            value: { type: 'string', controls: { active: '../kind === "a"' } },
          },
        },
        {
          properties: {
            value: { type: 'number', controls: { active: '../kind === "b"' } },
          },
        },
      ],
    });
    settleFieldNodeMount(
      root,
      { kind: 'a', value: 'hello' },
      WriteOption.Overwrite,
    );
    writeSettlementFixture(
      root.__childrenByName__!.kind,
      'b',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    writeSettlementFixture(
      root.__childrenByName__!.value,
      3,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    writeSettlementFixture(
      root.__childrenByName__!.kind,
      'none',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(readInactiveValuesAt(root, '')).toEqual([
      { path: '/value', value: 'hello' },
    ]);
  });

  it('WRITE-087 ignores detached replacement and enumerates its retained source', () => {
    const schema = {
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        group: {
          type: 'object',
          controls: { active: '../flag' },
          properties: {
            leaf: { type: 'string' },
            deep: { type: 'object', properties: { x: { type: 'number' } } },
          },
        },
      },
    } as const;
    const { root } = createTestTree(schema);
    settleFieldNodeMount(
      root,
      { flag: true, group: { leaf: 'a', deep: { x: 1 } } },
      WriteOption.Overwrite,
    );
    const group = root.__childrenByName__!.group;
    writeSettlementFixture(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    writeSettlementFixture(
      group,
      { leaf: 'z', deep: { x: 9 } },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    writeSettlementFixture(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    const initial = createTestTree(schema).root;
    settleFieldNodeMount(
      initial,
      { flag: false, group: { leaf: 'a', deep: { x: 1 } } },
      WriteOption.Overwrite,
    );
    const expected = [
      { path: '/group/leaf', value: 'a' },
      { path: '/group/deep/x', value: 1 },
    ];
    expect(readInactiveValuesAt(root, '')).toEqual(expected);
    expect(readInactiveValuesAt(root, '')).toEqual(
      readInactiveValuesAt(initial, ''),
    );
    writeSettlementFixture(
      root.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(
      root.__childrenByName__?.group?.__childrenByName__?.leaf?.source,
    ).toBe('a');
    expect(
      root.__childrenByName__?.group?.__childrenByName__?.deep
        ?.__childrenByName__?.x?.source,
    ).toBe(1);
  });

  it('WRITE-087 ignores a detached leaf write beside retained siblings', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        group: {
          type: 'object',
          controls: { active: '../flag' },
          properties: {
            leaf: { type: 'string' },
            deep: { type: 'object', properties: { x: { type: 'number' } } },
          },
        },
      },
    });
    settleFieldNodeMount(
      root,
      { flag: true, group: { leaf: 'a', deep: { x: 1 } } },
      WriteOption.Overwrite,
    );
    const leaf = root.__childrenByName__!.group.__childrenByName__!.leaf;
    writeSettlementFixture(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    const unchangedX = readInactiveValuesAt(root, '')?.find(
      (entry) => entry.path === '/group/deep/x',
    );
    writeSettlementFixture(
      leaf,
      'newer',
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    writeSettlementFixture(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(readInactiveValuesAt(root, '')).toEqual([
      { path: '/group/leaf', value: 'a' },
      { path: '/group/deep/x', value: 1 },
    ]);
    expect(
      readInactiveValuesAt(root, '')?.find(
        (entry) => entry.path === '/group/deep/x',
      ),
    ).toBe(unchangedX);
    writeSettlementFixture(
      root.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(
      root.__childrenByName__?.group?.__childrenByName__?.leaf?.source,
    ).toBe('a');
    expect(
      root.__childrenByName__?.group?.__childrenByName__?.deep
        ?.__childrenByName__?.x?.source,
    ).toBe(1);
  });

  it('WRITE-087 lists inactive values in blueprint document order', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        zeta: { type: 'string', controls: { active: '../flag' } },
        alpha: { type: 'string', controls: { active: '../flag' } },
      },
    });
    settleFieldNodeMount(
      root,
      { flag: true, zeta: 'Z', alpha: 'A' },
      WriteOption.Overwrite,
    );
    writeSettlementFixture(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(readInactiveValuesAt(root, '')?.map((entry) => entry.path)).toEqual([
      '/zeta',
      '/alpha',
    ]);
  });

  it('WRITE-087 reuses inactive array and entry references on unrelated commits', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        other: { type: 'number' },
        secret: { type: 'string', controls: { active: '../flag' } },
      },
    });
    loadFieldNodeAtMount(
      root,
      { flag: true, other: 1, secret: 'held' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    const inactive = readInactiveValuesAt(root, '');
    const entry = inactive?.[0];
    const latentIteration = vi.spyOn(slotValues, 'collectHostSlotValues');
    writeFieldNode(
      root.__childrenByName__!.other,
      2,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(readInactiveValuesAt(root, '')).toBe(inactive);
    expect(readInactiveValuesAt(root, '')?.[0]).toBe(entry);
    expect(latentIteration).not.toHaveBeenCalled();
  });

  it('WRITE-087 includes a detached host that holds a wrong-kind value', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        group: {
          type: 'object',
          controls: { active: '../flag' },
          properties: {
            leaf: { type: 'string' },
          },
        },
      },
    });
    settleFieldNodeMount(
      root,
      { flag: true, group: 'wrong' },
      WriteOption.Overwrite,
    );
    writeSettlementFixture(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(readInactiveValuesAt(root, '')).toEqual([
      { path: '/group', value: 'wrong' },
    ]);
  });

  it('25C-04 reuses the effective-schema memo while active declarations remain stable', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        value: { type: 'number' },
      },
    });
    writeSettlementFixture(
      root,
      { value: 1 },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    const effective = root.__childrenByName__!.value.__schema__;
    writeSettlementFixture(
      root.__childrenByName__!.value,
      2,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__!.value.__schema__).toBe(effective);
  });

  it('SETTLE-043 retains calculated references across an equal gated write', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        value: { type: 'string', controls: { active: '../flag' } },
      },
    });
    writeSettlementFixture(
      root,
      { flag: true, value: 'same' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    const outputValue = root.__outputValue__;
    const value = root.__value__;
    const children = root.children;
    const revision = root.__childrenByName__!.value.__revisionLedger__;
    writeSettlementFixture(
      root,
      outputValue,
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__outputValue__).toBe(outputValue);
    expect(root.__value__).toBe(value);
    expect(root.children).toBe(children);
    expect(root.__childrenByName__!.value.__revisionLedger__).toBe(revision);
  });

  it('SETTLE-043 keeps a NaN child parent reference on an unrelated equal write', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { root } = createTestTree({
      type: 'object',
      properties: {
        amount: { type: 'number' },
        sibling: { type: 'string' },
      },
    });
    writeSettlementFixture(
      root,
      { amount: NaN, sibling: 'same' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    const outputValue = root.__outputValue__;
    const value = root.__value__;
    const sibling = root.__childrenByName__?.sibling;
    if (!sibling) throw new Error('Expected a sibling after the initial write');
    writeSettlementFixture(
      sibling,
      'same',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__outputValue__).toBe(outputValue);
    expect(root.__value__).toBe(value);
    expect(root.behavior.assemble(root, root.children ?? [])).toBe(value);
  });

  it('VALUE-037 warns about non-JSON data inside a whole terminal value only in development', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const first = createTestTree({
      type: 'object',
      options: { terminal: true },
    }).root;
    writeSettlementFixture(
      first,
      { bad: undefined },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(warn).not.toHaveBeenCalled();
    expect([...(first.runtime.pendingWarningRecords?.values() ?? [])]).toEqual([
      expect.objectContaining({
        code: 'SCHEMA_FORM_WARNING.NON_JSON_WHOLE_VALUE',
        details: { path: '', innerPaths: ['/bad'] },
      }),
    ]);
    warn.mockClear();
    vi.stubEnv('NODE_ENV', 'production');
    const second = createTestTree({
      type: 'object',
      options: { terminal: true },
    }).root;
    writeSettlementFixture(
      second,
      { bad: undefined },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(warn).not.toHaveBeenCalled();
    expect(second.runtime.pendingWarningRecords?.size ?? 0).toBe(0);
  });
});
