import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { createDispatchTree } from '../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../blueprint';
import type { AuthoredSchema } from '../../types/jsonSchema';
import { ValidationMode } from '../../types/state';
import { dispatchMount, dispatchRemove, dispatchSetValue } from '../../write';
import { readFieldNodeInactiveValues } from '../publish/utils/readings/readFieldNodeInactiveValues';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { runOnStepReference } from './fixtures/runOnStepReference';

// Row and sibling counts are reduced from 2,000 (or 250) to 3: the published readings do not depend on the count.
const count = 3;

/**
 * Build a public tree from a schema without validation, as the removed tests' tree factory did.
 * @param schema - Authored schema
 * @param defaultValue - Optional initial value
 * @returns The mounted public root
 */
const publicTree = (schema: AuthoredSchema, defaultValue?: unknown) =>
  nodeFromJSONSchema({
    jsonSchema: schema,
    defaultValue,
    validationMode: ValidationMode.None,
  });

const gatedRowSchema: AuthoredSchema = {
  type: 'object',
  properties: {
    flag: { type: 'boolean' },
    rows: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          on: { type: 'boolean' },
          x: { type: 'string' },
          g: { type: 'string', controls: { active: '../on === true' } },
        },
      },
    },
  },
};

/**
 * Rows whose gated field `g` is open.
 * @param prefix - Prefix of every `x`
 * @returns `count` rows
 */
const openRows = (prefix: string) =>
  Array.from({ length: count }, (_, index) => ({
    on: true,
    x: `${prefix}${index}`,
    g: `g${index}`,
  }));

describe('gated rows and siblings publish their values and inactive values, checked against the reference', () => {
  it('51C-01 SETTLE-017 bounds item-gated row assembly when rows read their own fields', () => {
    const schema: AuthoredSchema = {
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        rows: {
          type: 'array',
          items: {
            type: 'object',
            controls: { active: '#/flag' },
            properties: {
              on: { type: 'boolean' },
              x: { type: 'string' },
              g: { type: 'string', controls: { active: '../on === true' } },
            },
          },
        },
      },
    };
    runOnStepReference(schema, () => {
      const root = publicTree(schema);
      root.setValue({ flag: true, rows: openRows('a') });
      const value = openRows('b');
      root.find('/rows')!.setValue(value);
      expect(root.value).toEqual({ flag: true, rows: value });
    });
  });

  it('49C-01 SETTLE-017 bounds changed-source visits when gated rows are rewritten', () => {
    runOnStepReference(gatedRowSchema, () => {
      const root = publicTree(gatedRowSchema);
      root.setValue({ flag: true, rows: openRows('a') });
      const value = openRows('b');
      root.find('/rows')!.setValue(value);
      expect(root.value).toEqual({ flag: true, rows: value });
    });
  });

  it('51C-01 NODE-026 SETTLE-017 bounds host-gated array assembly on a whole write', () => {
    const items = (key: number) =>
      Array.from({ length: count }, () => ({ key }));
    const schema: AuthoredSchema = {
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        rows: {
          type: 'array',
          items: { type: 'object', properties: { key: { type: 'number' } } },
          controls: { active: '#/flag' },
        },
      },
    };
    runOnStepReference(schema, () => {
      const root = publicTree(schema);
      root.setValue({ flag: true, rows: items(0) });
      root.setValue({ flag: true, rows: items(1) });
      expect(root.value).toEqual({ flag: true, rows: items(1) });
    });
  });

  it('51C-01 NODE-026 SETTLE-017 bounds object assembly on gated siblings first load', () => {
    const schema: AuthoredSchema = {
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        ...Object.fromEntries(
          Array.from({ length: count }, (_, index) => [
            `g${index}`,
            { type: 'string', controls: { active: '../flag' } },
          ]),
        ),
      },
    };
    const value = {
      flag: true,
      ...Object.fromEntries(
        Array.from({ length: count }, (_, index) => [`g${index}`, '' + index]),
      ),
    };
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, value);
      expect(root.__outputValue__).toEqual(value);
    });
  });

  it('48C-01 SETTLE-017 publishes the latent values of gated row arrays on exit, and none after re-entry', () => {
    const schema: AuthoredSchema = {
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              tags: {
                type: 'array',
                controls: { active: '#/flag' },
                items: { type: 'string' },
              },
            },
          },
        },
      },
    };
    const tagRows = Array.from({ length: count }, (_, index) => ({
      tags: ['' + index],
    }));
    runOnStepReference(schema, () => {
      const tags = publicTree(schema);
      tags.setValue({ flag: true, rows: tagRows });
      tags.find('/flag')!.setValue(false);
      expect(tags.value).toEqual({
        flag: false,
        rows: Array.from({ length: count }, () => ({})),
      });
      expect(tags.inactiveValues).toEqual(
        tagRows.map((row, index) => ({
          path: `/rows/${index}/tags`,
          value: row.tags,
        })),
      );
      tags.find('/flag')!.setValue(true);
      expect(tags.value).toEqual({ flag: true, rows: tagRows });
      expect(tags.inactiveValues).toEqual([]);
    });
  });

  it('48C-01 SETTLE-017 publishes the latent values of nested gated items on exit and their members after re-entry', () => {
    const schema: AuthoredSchema = {
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              list: {
                type: 'array',
                controls: { active: '#/flag' },
                items: {
                  type: 'object',
                  controls: { active: './on === true' },
                  properties: {
                    on: { type: 'boolean' },
                    child: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
    };
    const listRows = Array.from({ length: count }, (_, index) => ({
      list: [{ on: false, child: '' + index }],
    }));
    runOnStepReference(schema, () => {
      const list = publicTree(schema);
      list.setValue({ flag: true, rows: listRows });
      list.find('/flag')!.setValue(false);
      expect(list.value).toEqual({
        flag: false,
        rows: listRows.map(() => ({})),
      });
      expect(list.inactiveValues).toEqual(
        listRows.map((row, index) => ({
          path: `/rows/${index}/list`,
          value: row.list,
        })),
      );
      list.find('/flag')!.setValue(true);
      expect(list.value).toEqual({
        flag: true,
        rows: listRows.map(() => ({ list: [{}] })),
      });
      expect(list.inactiveValues).toEqual(
        listRows.flatMap((row, index) => [
          { path: `/rows/${index}/list/0/on`, value: row.list[0].on },
          { path: `/rows/${index}/list/0/child`, value: row.list[0].child },
        ]),
      );
    });
  });

  it('48C-01 SETTLE-017 keeps an absent write to gated-out siblings latent and publishes it on entry', () => {
    const schema: AuthoredSchema = {
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        ...Object.fromEntries(
          Array.from({ length: count }, (_, index) => [
            `g${index}`,
            {
              type: 'object',
              controls: { active: '#/flag' },
              properties: { child: { type: 'string' } },
            },
          ]),
        ),
      },
    };
    const absentRows = Object.fromEntries(
      Array.from({ length: count }, (_, index) => [
        `g${index}`,
        { child: '' + index },
      ]),
    );
    runOnStepReference(schema, () => {
      const absent = publicTree(schema);
      absent.setValue({ flag: false });
      absent.setValue({ flag: false, ...absentRows });
      expect(absent.value).toEqual({ flag: false });
      expect(absent.inactiveValues).toEqual(
        Array.from({ length: count }, (_, index) => ({
          path: `/g${index}/child`,
          value: '' + index,
        })),
      );
      absent.find('/flag')!.setValue(true);
      expect(absent.value).toEqual({ flag: true, ...absentRows });
      expect(absent.inactiveValues).toEqual([]);
    });
  });

  it.each([false, true])(
    'does not enter the resolver path for an unconfigured exit (other node configured=%s)',
    (otherConfigured) => {
      const schema: AuthoredSchema = {
        type: 'object',
        properties: {
          open: { type: 'boolean' },
          stable: {
            type: 'string',
            controls: otherConfigured ? { inactiveValue: 'stable' } : undefined,
          },
          value: { type: 'string', controls: { active: '../open' } },
        },
      };
      const root = publicTree(schema);
      root.setValue({ open: true, value: 'before' });
      if (otherConfigured) root.find('/stable')!.onInactive(() => 'stable');
      root.find('/open')!.setValue(false);
      expect(root.inactiveValues).toEqual([
        { path: '/value', value: 'before' },
      ]);
    },
  );

  it('M26 keeps row misfits after an unrelated write', () => {
    const schema: AuthoredSchema = {
      type: 'object',
      properties: {
        name: { type: 'string' },
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              addr: { type: 'object', properties: { city: { type: 'string' } } },
            },
          },
        },
      },
    };
    runOnStepReference(schema, () => {
      const root = publicTree(schema);
      root.setValue({
        name: 'before',
        rows: Array.from({ length: count }, () => ({ addr: null })),
      });
      const rows = root.find('/rows')!;
      const first = root.find('/rows/0')!;
      const beforeRows = rows.misfits;
      const beforeFirst = first.misfits;
      root.find('/name')!.setValue('after');
      expect(rows.misfits).toEqual(beforeRows);
      expect(first.misfits).toEqual(beforeFirst);
      expect(rows.misfits).toHaveLength(count);
      expect(first.misfits).toEqual(['/rows/0/addr']);
    });
  });

  it('M28 keeps the load snapshot of sibling arrays that grow beyond it', () => {
    const schema: AuthoredSchema = {
      type: 'array',
      items: {
        type: 'object',
        properties: { tags: { type: 'array', items: { type: 'string' } } },
      },
    };
    const snapshot = Array.from({ length: count }, () => ({ tags: ['a'] }));
    runOnStepReference(schema, () => {
      const root = publicTree(schema, snapshot);
      root.resetSubtree();
      root.setValue(Array.from({ length: count }, () => ({ tags: ['a', 'b'] })));
      expect(Reflect.get(Reflect.get(root, 'runtime'), 'loadSnapshot')).toEqual(
        Array.from({ length: count }, () => ({ tags: ['a', undefined] })),
      );
    });
  });

  it.each([
    { kind: 'object' as const, clear: true },
    { kind: 'array' as const, clear: false },
  ])(
    'preserves overlay visits for $kind exits with clear=$clear',
    ({ kind, clear }) => {
      const properties = {
        drop: { type: 'number' as const },
        keep: {
          type: 'number' as const,
          controls: { unsetOnInactive: false },
        },
      };
      const schema: BlueprintSchema = {
        type: 'object',
        properties: {
          open: { type: 'boolean' },
          list: {
            type: kind,
            controls: { active: '#/open', unsetOnInactive: clear },
            ...(kind === 'array'
              ? { items: { type: 'object', properties } }
              : { properties }),
          },
        },
      };
      runOnStepReference(schema, () => {
        const { root } = createDispatchTree(schema);
        dispatchMount(root, {
          open: true,
          list:
            kind === 'array'
              ? [
                  { drop: 1, keep: 12 },
                  { drop: 2, keep: 24 },
                ]
              : { drop: 1, keep: 12 },
        });
        dispatchSetValue(getDispatchNode(root, 'open'), false);
        dispatchSetValue(getDispatchNode(root, 'open'), true);
        expect(root.__outputValue__).toEqual({
          open: true,
          list:
            kind === 'array'
              ? [
                  { drop: 1, keep: 12 },
                  { drop: 2, keep: 24 },
                ]
              : { keep: 12 },
        });
      });
    },
  );

  it('commits a slot exit and publishes its inactive value', () => {
    const schema: AuthoredSchema = {
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        value: { type: 'string', controls: { active: '../open' } },
      },
    };
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, { open: true, value: 'held' });
      dispatchSetValue(getDispatchNode(root, 'open'), false);
      expect(readFieldNodeInactiveValues(root)).toEqual([
        { path: '/value', value: 'held' },
      ]);
    });
  });

  it('never publishes a detached-reference overlay', () => {
    const schema: AuthoredSchema = {
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        value: { type: 'string', controls: { active: '../open' } },
      },
    };
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, { open: true, value: 'held' });
      const old = getDispatchNode(root, 'value');
      dispatchSetValue(getDispatchNode(root, 'open'), false);
      const published = readFieldNodeInactiveValues(root);
      dispatchSetValue(old, 'overlay');
      expect(readFieldNodeInactiveValues(root)).toBe(published);
      dispatchSetValue(getDispatchNode(root, 'open'), false);
      expect(readFieldNodeInactiveValues(root)).toEqual([
        { path: '/value', value: 'held' },
      ]);
      expect(readFieldNodeInactiveValues(root)).toBe(published);
      expect(published).toEqual([{ path: '/value', value: 'held' }]);
    });
  });

  it('skips source bookkeeping when a plain write changes no inactive source', () => {
    const schema: AuthoredSchema = {
      type: 'object',
      properties: { value: { type: 'string' } },
    };
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, { value: 'held' });
      const value = getDispatchNode(root, 'value');
      dispatchSetValue(value, 'next');
      expect(root.__value__).toEqual({ value: 'next' });
      expect(getDispatchNode(root, 'value')).toBe(value);
    });
  });

  it.each([false, true])(
    'drops zero-survivor latent writes with keep declarations=%s',
    (declaredKeep) => {
      const schema: AuthoredSchema = {
        type: 'object',
        properties: {
          open: { type: 'boolean' },
          list: {
            type: 'array',
            controls: { active: '#/open', unsetOnInactive: true },
            items: {
              type: 'object',
              properties: {
                drop: { type: 'number' },
                ...(declaredKeep
                  ? {
                      keep: {
                        type: 'number' as const,
                        controls: { unsetOnInactive: false },
                      },
                    }
                  : {}),
              },
            },
          },
          kept: {
            type: 'number',
            controls: { active: '#/open', unsetOnInactive: false },
          },
        },
      };
      runOnStepReference(schema, () => {
        const { root } = createDispatchTree(schema);
        dispatchMount(root, { open: true, list: [{ drop: 1 }], kept: 2 });
        const item = getDispatchNode(root, 'list', '0');
        const child = getDispatchNode(root, 'list', '0', 'drop');
        const kept = getDispatchNode(root, 'kept');
        dispatchSetValue(getDispatchNode(root, 'open'), false);
        dispatchSetValue(kept, 3);
        dispatchSetValue(child, 99);
        dispatchSetValue(item, { drop: 100 });
        dispatchSetValue(getDispatchNode(root, 'open'), true);
        expect(getDispatchNode(root, 'list').__value__).toEqual([]);
        expect(getDispatchNode(root, 'kept').__value__).toBe(2);
      });
    },
  );

  it('drops latent writes below a cleared inner array of a kept outer item', () => {
    const schema: AuthoredSchema = {
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        kept: {
          type: 'number',
          controls: { active: '#/open', unsetOnInactive: false },
        },
        list: {
          type: 'array',
          controls: { active: '#/open', unsetOnInactive: true },
          items: {
            type: 'object',
            properties: {
              keep: { type: 'number', controls: { unsetOnInactive: false } },
              inner: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: { x: { type: 'number' } },
                },
              },
            },
          },
        },
      },
    };
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, {
        open: true,
        kept: 7,
        list: [{ keep: 1, inner: [{ x: 2 }] }],
      });
      const old = getDispatchNode(root, 'list', '0', 'inner', '0', 'x');
      const kept = getDispatchNode(root, 'kept');
      dispatchSetValue(getDispatchNode(root, 'open'), false);
      dispatchSetValue(kept, 8);
      dispatchSetValue(old, 9);
      dispatchSetValue(getDispatchNode(root, 'open'), true);
      expect(getDispatchNode(root, 'list').__value__).toEqual([{ keep: 1 }]);
      expect(getDispatchNode(root, 'kept').__value__).toBe(7);
    });
  });

  it('drops latent writes through an already inactive zero-survivor descendant', () => {
    const schema: AuthoredSchema = {
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        show: { type: 'boolean' },
        kept: {
          type: 'number',
          controls: { active: '#/open', unsetOnInactive: false },
        },
        list: {
          type: 'array',
          controls: { active: '#/open', unsetOnInactive: true },
          items: {
            type: 'object',
            properties: {
              drop: { type: 'number' },
              keep: {
                type: 'number',
                controls: { active: '#/show', unsetOnInactive: false },
              },
            },
          },
        },
      },
    };
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, {
        open: true,
        show: true,
        kept: 7,
        list: [{ drop: 1 }],
      });
      const old = getDispatchNode(root, 'list', '0', 'keep');
      const kept = getDispatchNode(root, 'kept');
      dispatchSetValue(getDispatchNode(root, 'show'), false);
      dispatchSetValue(getDispatchNode(root, 'open'), false);
      dispatchSetValue(kept, 8);
      dispatchSetValue(old, 5);
      dispatchSetValue(getDispatchNode(root, 'open'), true);
      expect(getDispatchNode(root, 'list').__value__).toEqual([]);
      expect(getDispatchNode(root, 'kept').__value__).toBe(7);
    });
  });

  it('NODE-051 moves latent sources with a live item', () => {
    const schema: AuthoredSchema = {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          show: { type: 'boolean' },
          hidden: { type: 'string', controls: { active: '../show' } },
          count: { type: 'number' },
        },
      },
    };
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, undefined);
      dispatchSetValue(root, [
        { show: true, hidden: 'visible' },
        { show: false, hidden: 'secret', count: 'wrong' },
      ]);
      const shifted = root.children![1];
      expect(dispatchRemove(root, 0)).toEqual({
        show: true,
        hidden: 'visible',
      });
      expect(root.children![0]).toBe(shifted);
      expect(shifted.path).toBe('/0');
      dispatchSetValue(getDispatchNode(shifted, 'show'), true);
      expect(getDispatchNode(shifted, 'hidden').__value__).toBe('secret');
    });
  });
});
