import { describe, expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import { createDispatchTree } from '@/schema-form/core/engine/__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '@/schema-form/core/engine/__tests__/fixtures/createDispatchTree';
import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import { ValidationMode } from '@/schema-form/core/engine/foundations/types/state';
import {
  dispatchBatch,
  dispatchMount,
  dispatchPush,
  dispatchRemove,
  dispatchSetValue,
} from '@/schema-form/core/engine/processes/dispatch';

/*
 * Gate binding at the frame where a condition is introduced: a root fragment, shared templates,
 * tuples and nested arrays, recursion edges, reads above a recursive item, aliases around a cycle,
 * moved items, convergence within one settlement and an item-local type conflict.
 */

type Node = DispatchTestNode;

const mount = (schema: BlueprintSchema, value: unknown): Node => {
  const { root, runtime } = createDispatchTree(
    schema,
    value,
    createTestValidator(),
  );
  runtime.validationMode = ValidationMode.None;
  dispatchMount(root, value, { deferValidation: true });
  return root;
};

const at = (root: Node, path: string): Node | undefined => {
  let node: Node | undefined = root;
  for (const name of path.split('/').slice(1)) {
    node = node?.__childrenByName__?.[name];
    if (!node) return undefined;
  }
  return node;
};

const need = (root: Node, path: string): Node => {
  const node = at(root, path);
  if (!node) throw new Error(`absent ${path}`);
  return node;
};

/** One keyword of a node's effective schema; `absent` when the node is not live. */
const keyword = (root: Node, path: string, name: string): unknown => {
  const schema = at(root, path)?.__schema__.schema;
  if (!schema || typeof schema !== 'object') return 'absent';
  return Reflect.get(schema, name);
};

/** The same keyword read at several paths, in path order. */
const keywords = (root: Node, paths: readonly string[], name: string) =>
  paths.map((path) => keyword(root, path, name));

const aliasTarget = {
  type: 'object',
  properties: { kind: { type: 'string' }, value: { type: 'string' } },
  if: { properties: { kind: { const: 'strict' } }, required: ['kind'] },
  then: { properties: { value: { minLength: 3 } } },
} as const;

describe('aliases', () => {
  it('a shared template binds its local gate per frame and an overlay stays at its frame', () => {
    const root = mount(
      {
        type: 'object',
        properties: {
          left: {
            allOf: [{ $ref: '#/$defs/D' }],
            if: { properties: { kind: { const: 'L' } }, required: ['kind'] },
            then: { properties: { value: { maxLength: 9 } } },
          },
          right: { $ref: '#/$defs/D' },
        },
        $defs: { D: aliasTarget },
      },
      {
        left: { kind: 'strict', value: 'a' },
        right: { kind: 'L', value: 'a' },
      },
    );
    const read = () => ({
      left: [
        keyword(root, '/left/value', 'minLength'),
        keyword(root, '/left/value', 'maxLength'),
      ],
      right: [
        keyword(root, '/right/value', 'minLength'),
        keyword(root, '/right/value', 'maxLength'),
      ],
    });
    const mounted = read();
    dispatchSetValue(need(root, '/left/kind'), 'L');
    const leftL = read();
    dispatchSetValue(need(root, '/right/kind'), 'strict');
    const rightStrict = read();
    expect({ mounted, leftL, rightStrict }).toEqual({
      mounted: { left: [3, undefined], right: [undefined, undefined] },
      leftL: { left: [undefined, 9], right: [undefined, undefined] },
      rightStrict: { left: [undefined, 9], right: [3, undefined] },
    });
  });
});

const branchItem = (recursive: Record<string, unknown>) => ({
  type: 'object',
  controls: { discriminator: 'kind' },
  properties: {
    kind: { type: 'string' },
    value: { type: 'string' },
    ...recursive,
  },
  oneOf: [
    { properties: { kind: { const: 'x' }, value: { minLength: 3 } } },
    { properties: { kind: { const: 'y' }, value: { minLength: 5 } } },
    { properties: { kind: { const: 'strict' } } },
  ],
});

describe('two recursion edges', () => {
  const ref = { type: 'array', items: { $ref: '#/$defs/item' } };
  const schema: BlueprintSchema = {
    type: 'array',
    items: { $ref: '#/$defs/item' },
    $defs: {
      item: {
        ...branchItem({ left: ref, right: ref }),
        if: { properties: { kind: { const: 'strict' } }, required: ['kind'] },
        then: {
          properties: {
            right: { items: { properties: { value: { maxLength: 4 } } } },
            left: { items: { properties: { value: { maxLength: 6 } } } },
          },
        },
      },
    },
  };
  const leaf = (kind: string) => ({ kind, value: 'a', left: [], right: [] });
  it.each([
    ['left', 'right', 4],
    ['right', 'left', 6],
  ] as const)(
    'parent under %s, children under %s',
    (outer, inner, maxLength) => {
      const parent = {
        ...leaf('strict'),
        [inner]: [leaf('x'), leaf('y')],
      };
      const root = mount(schema, [{ ...leaf('x'), [outer]: [parent] }]);
      const target = `/0/${outer}/0/${inner}/1`;
      const observed = {
        value: [
          keyword(root, `${target}/value`, 'minLength'),
          keyword(root, `${target}/value`, 'maxLength'),
        ],
        sibling: keyword(root, `/0/${outer}/0/${inner}/0/value`, 'maxLength'),
        outer: keyword(root, `/0/${outer}/0/value`, 'maxLength'),
      };
      expect(observed).toEqual({
        value: [5, maxLength],
        sibling: maxLength,
        outer: undefined,
      });
    },
  );
});

describe('a moved item', () => {
  it('a retained item keeps its own branch and a replacement does not inherit its memo', () => {
    const root = mount(
      {
        type: 'object',
        properties: { list: { type: 'array', items: branchItem({}) } },
      },
      {
        list: [
          { kind: 'x', value: 'a' },
          { kind: 'y', value: 'a' },
        ],
      },
    );
    const read = () =>
      ['/list/0/value', '/list/1/value'].map((path) =>
        keyword(root, path, 'minLength'),
      );
    const mounted = read();
    dispatchRemove(need(root, '/list'), 0);
    const moved = read();
    dispatchPush(need(root, '/list'), { kind: 'x', value: 'a' });
    const pushed = read();
    dispatchSetValue(need(root, '/list/1/kind'), 'y');
    const rewritten = read();
    dispatchSetValue(need(root, '/list/0/kind'), 'x');
    const firstX = read();
    expect({ mounted, moved, pushed, rewritten, firstX }).toEqual({
      mounted: [3, 5],
      moved: [5, 'absent'],
      pushed: [5, 3],
      rewritten: [5, 5],
      firstX: [3, 5],
    });
  });
});

describe('convergence within one settlement', () => {
  it('false, true, false in one batch leaves no true schema', () => {
    const item = {
      type: 'object',
      properties: {
        kind: { type: 'string' },
        value: { type: 'string' },
        children: { type: 'array', items: { $ref: '#/$defs/item' } },
      },
      if: { properties: { kind: { const: 'strict' } }, required: ['kind'] },
      then: {
        properties: {
          children: { items: { properties: { value: { minLength: 3 } } } },
        },
      },
    };
    const root = mount(
      { type: 'array', items: { $ref: '#/$defs/item' }, $defs: { item } },
      [
        {
          kind: 'loose',
          value: 'a',
          children: [{ kind: 'loose', value: 'a', children: [] }],
        },
      ],
    );
    dispatchBatch(root, () => {
      dispatchSetValue(need(root, '/0/kind'), 'strict');
      dispatchSetValue(need(root, '/0/kind'), 'loose');
    });
    const batched = keyword(root, '/0/children/0/value', 'minLength');
    dispatchBatch(root, () => {
      dispatchSetValue(need(root, '/0/kind'), 'loose');
      dispatchSetValue(need(root, '/0/kind'), 'strict');
    });
    const reversed = keyword(root, '/0/children/0/value', 'minLength');
    expect({ batched, reversed }).toEqual({ batched: undefined, reversed: 3 });
  });
});

/** Item whose `if` gives its number `v` the type `string` when `k` is `x`: an authoring conflict. */
const conflictList: BlueprintSchema = {
  type: 'object',
  properties: {
    list: {
      type: 'array',
      items: {
        type: 'object',
        properties: { k: { type: 'string' }, v: { type: 'number' } },
        if: { properties: { k: { const: 'x' } }, required: ['k'] },
        then: { properties: { v: { type: 'string' } } },
      },
    },
  },
};

/**
 * Mount the conflict list with a recording reporter and read what a consumer observes.
 * @param value - Load value
 * @returns `attempt` runs one operation and records a thrown error; `read` reports thrown codes,
 * delivered records, diagnostics, the stored value and the first item's effective schema
 */
const observeConflict = (value: unknown) => {
  const reports: string[] = [];
  const { root, runtime } = createDispatchTree(
    conflictList,
    value,
    createTestValidator(),
    {
      hasConsumer: () => true,
      report: (record) =>
        reports.push(`${record.level} ${record.code} ${record.path ?? ''}`),
    },
  );
  runtime.validationMode = ValidationMode.None;
  const thrown: string[] = [];
  const attempt = (where: string, run: () => void) => {
    try {
      run();
    } catch (error) {
      const code = error instanceof Error ? Reflect.get(error, 'code') : error;
      const path =
        error instanceof Error
          ? Reflect.get(Object(Reflect.get(error, 'details')), 'path')
          : undefined;
      thrown.push(`${where} ${String(code)} ${String(path ?? '')}`);
    }
  };
  attempt('load', () =>
    dispatchMount(root, value, { deferValidation: true }),
  );
  const read = () => {
    const item = at(root, '/list/0/v');
    return {
      thrown: [...thrown],
      reports: [...reports],
      status: runtime.diagnostics.status,
      cause: Reflect.get(runtime.diagnostics, 'cause'),
      value: root.__value__,
      itemType: Reflect.get(Object(item?.__schema__.schema), 'type'),
      itemConflict: item?.__schema__.hasTypeConflict,
    };
  };
  return { root, attempt, read };
};

describe('an item-local type conflict', () => {
  it('load, a write reaching the same state, and a later push report the same conflict', () => {
    const loaded = observeConflict({ list: [{ k: 'x', v: 1 }] });
    const viaLoad = loaded.read();
    loaded.attempt('push', () =>
      dispatchPush(need(loaded.root, '/list'), { k: 'y' }),
    );
    const loadThenPush = loaded.read();
    const written = observeConflict({ list: [{ k: 'y', v: 1 }] });
    written.attempt('write', () =>
      dispatchSetValue(need(written.root, '/list/0/k'), 'x'),
    );
    const viaWrite = written.read();
    written.attempt('push', () =>
      dispatchPush(need(written.root, '/list'), { k: 'y' }),
    );
    const writeThenPush = written.read();
    const { thrown: loadThrown, reports: loadReports, ...loadState } = viaLoad;
    const {
      thrown: writeThrown,
      reports: writeReports,
      ...writeState
    } = viaWrite;
    expect(writeState).toEqual(loadState);
    expect(loadState).toMatchObject({ value: { list: [{ k: 'x' }] }, itemConflict: true });
    expect(writeThrown.map((line) => line.replace(/^write /, ''))).toEqual(
      loadThrown.map((line) => line.replace(/^load /, '')),
    );
    expect(writeReports).toEqual(loadReports);
    const { thrown: pushThrownAfterLoad, ...afterLoadPush } = loadThenPush;
    const { thrown: pushThrownAfterWrite, ...afterWritePush } = writeThenPush;
    expect(afterWritePush).toEqual(afterLoadPush);
    expect(pushThrownAfterWrite.slice(writeThrown.length)).toEqual(
      pushThrownAfterLoad.slice(loadThrown.length),
    );
  });

  it('an item that its own condition gives another type does not settle', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        list: {
          type: 'array',
          items: {
            type: 'object',
            properties: { k: { type: 'number' } },
            allOf: [{ controls: { active: './k === 1' }, type: 'string' }],
          },
        },
      },
    };
    // The conflict takes `k` away, which ends the condition and the conflict and brings `k` back.
    const root = mount(schema, { list: [{ k: 2 }] });
    expect(() => dispatchSetValue(need(root, '/list/0/k'), 1)).toThrow(
      'Settlement budget exceeded',
    );
    expect(root.__value__).toEqual({ list: [{ k: 2 }] });
  });
});

describe('a root fragment', () => {
  it('every row consumes the root decision', () => {
    const rows = Array.from({ length: 8 }, () => ({ kind: 'b', v: 'x' }));
    const root = mount(
      {
        type: 'object',
        properties: {
          flag: { type: 'boolean' },
          rows: {
            type: 'array',
            items: {
              type: 'object',
              properties: { kind: { type: 'string' }, v: { type: 'string' } },
            },
          },
        },
        allOf: [
          {
            controls: { active: './flag === true' },
            properties: {
              rows: { items: { properties: { v: { minLength: 2 } } } },
            },
          },
        ],
      },
      { flag: false, rows },
    );
    const targets = rows.map((_, index) => `/rows/${index}/v`);
    const mounted = keywords(root, targets, 'minLength');
    dispatchSetValue(need(root, '/flag'), true);
    const flipped = keywords(root, targets, 'minLength');
    dispatchSetValue(need(root, '/flag'), false);
    const restored = keywords(root, targets, 'minLength');
    expect({ mounted, flipped, restored }).toEqual({
      mounted: targets.map(() => undefined),
      flipped: targets.map(() => 2),
      restored: targets.map(() => undefined),
    });
  });
});

describe('tuple and nested arrays', () => {
  it('the item at /1/4/2 reads its own kind and each selector consumes its own edge', () => {
    const root = mount(
      {
        type: 'array',
        prefixItems: [
          { type: 'string' },
          {
            type: 'array',
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: { kind: { type: 'string' } },
                if: {
                  properties: { kind: { const: 'n' } },
                  required: ['kind'],
                },
                then: { minProperties: 2 },
              },
            },
          },
        ],
      },
      ['s', [[], [], [], [], [{ kind: 's' }, { kind: 's' }, { kind: 'n' }]]],
    );
    const targets = ['/1/4/0', '/1/4/1', '/1/4/2'];
    const mounted = keywords(root, targets, 'minProperties');
    dispatchSetValue(need(root, '/1/4/0/kind'), 'n');
    dispatchSetValue(need(root, '/1/4/2/kind'), 's');
    const written = keywords(root, targets, 'minProperties');
    expect({ mounted, written }).toEqual({
      mounted: [undefined, undefined, 2],
      written: [2, undefined, undefined],
    });
  });
});

describe('a read above a recursive item', () => {
  it('only the subtree of the item whose parent changes follows the read', () => {
    const root = mount(
      {
        type: 'object',
        properties: {
          enabled: { type: 'boolean' },
          rows: { type: 'array', items: { $ref: '#/$defs/item' } },
        },
        $defs: {
          item: {
            type: 'object',
            properties: {
              enabled: { type: 'boolean' },
              value: { type: 'string' },
              children: { type: 'array', items: { $ref: '#/$defs/item' } },
            },
            allOf: [
              {
                controls: { active: '../../enabled === true' },
                properties: { value: { minLength: 3 } },
              },
            ],
          },
        },
      },
      {
        enabled: false,
        rows: [
          {
            enabled: true,
            value: 'a',
            children: [{ enabled: false, value: 'a', children: [] }],
          },
          {
            enabled: false,
            value: 'a',
            children: [{ enabled: false, value: 'a', children: [] }],
          },
        ],
      },
    );
    const targets = [
      '/rows/0/value',
      '/rows/0/children/0/value',
      '/rows/1/value',
      '/rows/1/children/0/value',
    ];
    const mounted = keywords(root, targets, 'minLength');
    dispatchSetValue(need(root, '/rows/1/enabled'), true);
    const second = keywords(root, targets, 'minLength');
    dispatchSetValue(need(root, '/rows/0/enabled'), false);
    const first = keywords(root, targets, 'minLength');
    expect({ mounted, second, first }).toEqual({
      mounted: [undefined, 3, undefined, undefined],
      second: [undefined, 3, undefined, 3],
      first: [undefined, undefined, undefined, 3],
    });
  });
});

describe('an alias inside and outside a cycle', () => {
  it('a standalone-only overlay never enters the forest', () => {
    const children = { type: 'array', items: { $ref: '#/$defs/item' } };
    const root = mount(
      {
        type: 'object',
        properties: {
          standalone: {
            $ref: '#/$defs/item',
            if: { properties: { kind: { const: 'x' } }, required: ['kind'] },
            then: {
              properties: {
                children: {
                  items: { properties: { value: { maxLength: 4 } } },
                },
              },
            },
          },
          forest: { type: 'array', items: { $ref: '#/$defs/item' } },
        },
        $defs: { item: branchItem({ children }) },
      },
      {
        standalone: {
          kind: 'x',
          value: 'a',
          children: [{ kind: 'y', value: 'a', children: [] }],
        },
        forest: [
          {
            kind: 'x',
            value: 'a',
            children: [{ kind: 'y', value: 'a', children: [] }],
          },
        ],
      },
    );
    const read = (path: string) => [
      keyword(root, path, 'minLength'),
      keyword(root, path, 'maxLength'),
    ];
    const observed = {
      standaloneChild: read('/standalone/children/0/value'),
      forestParent: read('/forest/0/value'),
      forestChild: read('/forest/0/children/0/value'),
    };
    expect(observed).toEqual({
      standaloneChild: [5, 4],
      forestParent: [3, undefined],
      forestChild: [5, undefined],
    });
  });
});
