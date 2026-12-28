import { isDeepStrictEqual } from 'node:util';
import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import {
  type FieldNode,
  buildFieldNodeTree,
  isArrayNode,
  mountFieldNode,
} from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import * as positions from '../../processes/settle/utils/positions/flushRebinds';
import { CELL } from '../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../structures/state/types/engineState';
import { captureForm, listFormDifferences } from '../fixtures/captureForm';
import {
  observeEngineOperations,
  readEngineState,
} from '../fixtures/engineObservers';
import { listReaderDifferences } from './fixtures/rebuiltForm/utils/listReaderDifferences';
import { readInstanceTree } from './fixtures/rebuiltForm/utils/readInstanceTree';

const number = { type: 'number' } as const;
const next = { $ref: '#/$defs/node' } as const;
const rows = { type: 'array', items: next } as const;

/** Hold the state of the mounted form for checks between inputs. */
function observe(create: () => FieldNode) {
  let engineState: EngineState | undefined;
  const stop = observeEngineOperations((engine) => () => {
    engineState = readEngineState(engine);
  });
  try {
    const root = create();
    return { root, engineState: engineState!, state: engineState!.state! };
  } finally {
    stop();
  }
}

/** A position that initially stops at an unopened property and later reaches a trimmed list. */
function openShell() {
  return observe(
    () =>
      nodeFromJSONSchema({
        jsonSchema: {
          type: 'object',
          properties: {
            rows,
            d: {
              ...number,
              controls: { derived: '/rows/0/next/next/r/1 + 1' },
            },
          },
          $defs: {
            node: {
              type: ['object', 'null'],
              properties: {
                r: {
                  type: 'array',
                  items: { type: ['number', 'null'] },
                  options: { omitTrailingEmpty: true },
                },
                next,
                seen: {
                  ...number,
                  controls: { derived: '((../next) || {}).x' },
                },
                first: { ...number, controls: { derived: '../r/0 + 1' } },
                x: number,
              },
            },
          },
        },
        defaultValue: { rows: [{ next: null }] },
      }) as FieldNode,
  );
}

it('drops a first write that cannot open the empty layout and loads a terminating value afterwards', () => {
  const value = { branch: { x: 1, next: { x: 3, next: null } } };
  const root = buildFieldNodeTree({
    jsonSchema: {
      type: 'object',
      properties: {
        branch: next,
        d: { ...number, controls: { derived: '/branch/next/x + 1' } },
      },
      $defs: {
        node: { type: ['object', 'null'], properties: { x: number, next } },
      },
    },
    defaultValue: value,
  });
  let engineState: EngineState | undefined;
  const stop = observeEngineOperations((engine) => () => {
    engineState = readEngineState(engine);
  });
  try {
    expect(() => root.setValue(value)).toThrow(
      expect.objectContaining({
        code: FormErrorCode.BudgetExceeded,
        details: expect.objectContaining({ cause: 'structureLimit' }),
      }),
    );
    expect(engineState!.state).toBeUndefined();
    mountFieldNode(root);
    expect(root.outputValue).toEqual({ ...value, d: 4 });
  } finally {
    stop();
  }
});

it('shares one cell per list through either recursive edge and keeps a moving reader with its own list', () => {
  const { root, state } = observe(
    () =>
      nodeFromJSONSchema({
        jsonSchema: {
          type: 'object',
          properties: {
            rows,
            first: { ...number, controls: { derived: '/rows/0/x + 1' } },
          },
          $defs: {
            node: {
              type: 'object',
              properties: {
                x: number,
                left: rows,
                right: rows,
                d: { ...number, controls: { derived: '../../0/x + 1' } },
                twice: { ...number, controls: { derived: '../../0/x * 2' } },
              },
            },
          },
        },
        defaultValue: {
          rows: [{ x: 1, left: [{ x: 3 }, { x: 5 }], right: [{ x: 7 }] }],
        },
      }) as FieldNode,
  );
  const left = root.find('/rows/0/left');
  if (!left || !isArrayNode(left)) throw new Error('Expected a list');
  const held = root.find('/rows/0/left/0');
  expect(root.find('/rows/0/d')!.value).toBe(2);
  expect(root.find('/rows/0/right/0/d')!.value).toBe(8);
  expect(root.find('/rows/0/left/1/d')!.value).toBe(4);
  left.insert(0, { x: 8 });
  expect(root.find('/rows/0/left/1')).toBe(held);
  expect(root.find('/rows/0/left/1/d')!.value).toBe(9);
  expect(root.find('/rows/0/left/1/twice')!.value).toBe(16);
  expect(root.find('/rows/0/right/0/d')!.value).toBe(8);
  for (const watch of state.watch)
    if (watch) expect(watch.get(0)).toHaveLength(1);
  expect(listReaderDifferences(state, readInstanceTree(state))).toEqual([]);
});

it('reads a whole object and a list from the actual parent after a property repeats', () => {
  const box = { type: 'object', properties: { x: number } } as const;
  const r = { type: 'array', items: number } as const;
  const { root, state } = observe(
    () =>
      nodeFromJSONSchema({
        jsonSchema: {
          type: 'object',
          properties: { box, r, branch: next },
          $defs: {
            node: {
              type: ['object', 'null'],
              properties: {
                box,
                r,
                next,
                seen: {
                  ...number,
                  controls: { derived: '((../../box) || {}).x' },
                },
                count: {
                  ...number,
                  controls: { derived: '((../../r) || []).length' },
                },
              },
            },
          },
        },
        defaultValue: {
          box: { x: 1 },
          r: [1],
          branch: {
            box: { x: 2 },
            r: [2, 3],
            next: {
              box: { x: 4 },
              r: [4, 5, 6],
              next: { next: null },
            },
          },
        },
      }) as FieldNode,
  );
  const values = () =>
    ['/branch', '/branch/next', '/branch/next/next'].map((path) => [
      root.find(path + '/seen')!.value,
      root.find(path + '/count')!.value,
    ]);
  expect(values()).toEqual([
    [1, 1],
    [2, 2],
    [4, 3],
  ]);
  root.find('/branch/next/box/x')!.setValue(9);
  root.find('/branch/r')!.setValue([8]);
  expect(values()).toEqual([
    [1, 1],
    [2, 1],
    [9, 3],
  ]);
  expect(listReaderDifferences(state, readInstanceTree(state))).toEqual([]);
});

it('does not subscribe to a row for a numeric key in a recursive object', () => {
  const { root, state } = observe(
    () =>
      nodeFromJSONSchema({
        jsonSchema: {
          type: 'object',
          properties: {
            top: next,
            d: { ...number, controls: { derived: '/top/next/0/f0 + 1' } },
          },
          $defs: {
            node: {
              type: ['object', 'null'],
              properties: {
                '0': { type: 'object', properties: { f0: number } },
                next,
              },
            },
          },
        },
        defaultValue: { top: { next: { '0': { f0: 1 }, next: null } } },
      }) as FieldNode,
  );
  expect(root.find('/d')!.value).toBe(2);
  root.find('/top/next/0/f0')!.setValue(7);
  expect(root.find('/d')!.value).toBe(8);
  expect(listReaderDifferences(state, readInstanceTree(state))).toEqual([]);
  expect(state.watch.filter(Boolean)).toEqual([]);
});

it('moves a cell that climbs out of a property region and reenters its shell', () => {
  const { root, state } = observe(
    () =>
      nodeFromJSONSchema({
        jsonSchema: {
          type: 'object',
          properties: { next },
          $defs: {
            node: {
              type: ['object', 'null'],
              properties: {
                next,
                r: { type: 'array', items: number },
                d: { ...number, controls: { derived: '../../next/r/0 + 1' } },
              },
            },
          },
        },
        defaultValue: {
          next: { r: [1], next: { r: [4], next: { r: [5], next: null } } },
        },
      }) as FieldNode,
  );
  const r = root.find('/next/next/r');
  const inner = root.find('/next/next/next/r');
  if (!r || !isArrayNode(r) || !inner || !isArrayNode(inner))
    throw new Error('Expected two lists');
  const d = root.find('/next/next/d')!;
  expect(d.value).toBe(5);
  r.insert(0, 8);
  expect(d.value).toBe(9);
  inner.insert(0, 7);
  expect(root.find('/next/next/next/d')!.value).toBe(8);
  r.remove(0);
  expect(d.value).toBe(5);
  expect(listReaderDifferences(state, readInstanceTree(state))).toEqual([]);
});

it('distinguishes a trimmed null from a public null in a formula', () => {
  const { root } = openShell();
  root.find('/rows/0/next')!.setValue({ next: { r: [2, null], next: null } });
  expect(root.find('/d')!.value).toBeUndefined();
  root.find('/rows/0/next/next/r')!.setValue([2, null, 6]);
  expect(root.find('/d')!.value).toBe(1);
});

it('restores the shell, readers and watches when an input stops after rebinding', () => {
  const { root, state, engineState } = openShell();
  const before = captureForm(engineState);
  const flush = positions.flushRebinds;
  const stop = vi
    .spyOn(positions, 'flushRebinds')
    .mockImplementation((form) => {
      flush(form);
      if (form.watch.some((watch) => watch?.has(1)))
        throw new Error('after binding');
    });
  const open = () =>
    root.find('/rows/0/next')!.setValue({ next: { r: [2, 6], next: null } });
  try {
    expect(open).toThrow('after binding');
  } finally {
    stop.mockRestore();
  }
  expect(listFormDifferences(engineState, before, isDeepStrictEqual)).toEqual(
    [],
  );
  expect(listReaderDifferences(state, readInstanceTree(state))).toEqual([]);
  open();
  expect(root.find('/d')!.value).toBe(7);
});

it('retains the same number of cells and readers across a hundred reopenings and reused rows', () => {
  const { root, state } = openShell();
  const measure = () => {
    const tree = readInstanceTree(state);
    expect(listReaderDifferences(state, tree)).toEqual([]);
    const ids = [...tree.ids];
    return [
      ids.filter((id) => state.kind[id] === CELL).length,
      ids.reduce(
        (sum, id) =>
          sum +
          (state.extReaders[id]?.size ?? 0) +
          (state.cellReaders[id]?.size ?? 0),
        0,
      ),
      ids.reduce((sum, id) => sum + (state.watch[id]?.size ?? 0), 0),
    ];
  };
  const list = root.find('/rows');
  if (!list || !isArrayNode(list)) throw new Error('Expected rows');
  const closed = measure();
  let opened: number[] | undefined;
  let afterClose: number[] | undefined;
  for (let round = 0; round < 100; round++) {
    const shell = root.find('/rows/0/next')!;
    shell.setValue({ x: round, next: { r: [2, round], next: null } });
    expect(root.find('/d')!.value).toBe(round + 1);
    expect(root.find('/rows/0/seen')!.value).toBe(round);
    expect(root.find('/rows/0/next/next/first')!.value).toBe(3);
    opened ??= measure();
    expect(measure()).toEqual(opened);
    shell.setValue(null);
    expect(root.find('/rows/0/next')!.value).toBeNull();
    afterClose ??= measure();
    expect(measure()).toEqual(afterClose);
    if (round % 2 === 1) {
      list.remove(0);
      list.push({ next: null });
      expect(measure()).toEqual(closed);
    }
  }
});
