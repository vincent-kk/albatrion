import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { isArrayNode } from '@/schema-form/core/surface';

import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import * as positions from '../flushRebinds';

/** Count the old entries exposed to copying and rollback at each replacement of one watch list. */
class WatchProbe extends Map<number, number[]> {
  replaced = 0;
  writes = 0;

  override set(key: number, cells: number[]) {
    this.replaced += this.get(key)?.length ?? 0;
    this.writes++;
    return super.set(key, cells);
  }
}

it.each([false, true])(
  'installs one bucket for different suffixes at a shared position, recursive = %s',
  (recursive) => {
    const count = 64;
    const number = { type: 'number' } as const;
    const fields = Object.fromEntries(
      Array.from({ length: count }, (_, index) => ['f' + index, number]),
    );
    const row = Object.fromEntries(
      Array.from({ length: count }, (_, index) => ['f' + index, index]),
    );
    const r = {
      type: 'array',
      items: { type: 'object', properties: fields },
    } as const;
    const next = { $ref: '#/$defs/node' } as const;
    const path = recursive ? '/top/next/next/r/0/' : '/r/0/';
    const formulas = Object.fromEntries(
      Array.from({ length: count }, (_, index) => [
        'd' + index,
        { ...number, controls: { derived: path + 'f' + index + ' + 1' } },
      ]),
    );
    const probes: WatchProbe[] = [];
    const flush = positions.flushRebinds;
    const spy = vi
      .spyOn(positions, 'flushRebinds')
      .mockImplementation((state) => {
        if (state.rebinds.size === 0) return flush(state);
        const slots: number[] = [];
        for (const [id, kind] of state.kind.entries()) {
          const slot = state.slot[id]!;
          if (kind !== ARRAY || state.watch[slot]) continue;
          const probe = new WatchProbe();
          state.watch[slot] = probe;
          probes.push(probe);
          slots.push(slot);
        }
        try {
          flush(state);
        } finally {
          for (const slot of slots)
            if (!state.watch[slot]?.size) state.watch[slot] = undefined;
        }
      });
    try {
      const root = nodeFromJSONSchema({
        jsonSchema: {
          type: 'object',
          properties: { ...(recursive ? { top: next } : { r }), ...formulas },
          $defs: {
            node: { type: ['object', 'null'], properties: { r, next } },
          },
        },
        defaultValue: recursive ? { top: { next: null } } : { r: [row] },
      });
      if (recursive)
        root.find('/top/next')!.setValue({ next: { next: null, r: [row] } });
      expect(root.find('/d0')!.value).toBe(1);
      expect(root.find('/d63')!.value).toBe(count);
      const active = probes.filter((probe) => probe.size > 0);
      expect(active).toHaveLength(1);
      expect(active[0]!.get(0)).toHaveLength(count);
      expect(active[0]!.replaced).toBe(0);
      expect(active[0]!.writes).toBe(1);
    } finally {
      spy.mockRestore();
    }
  },
);

it('watches a position when a second declaration supplies the list', () => {
  const number = { type: 'number' } as const;
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        on: number,
        rows: {
          type: 'array',
          items: {
            type: 'object',
            allOf: [
              {
                controls: { active: '/on === 1' },
                properties: {
                  r: { type: 'object', properties: { x: number } },
                },
              },
              {
                controls: { active: '/on === 2' },
                properties: { r: { type: 'array', items: number } },
              },
            ],
          },
        },
        d: { ...number, controls: { derived: '/rows/0/r/0 + 1' } },
      },
    },
    defaultValue: { on: 2, rows: [{ r: [3] }] },
  });
  expect(root.find('/d')!.value).toBe(4);
  const r = root.find('/rows/0/r');
  if (!r || !isArrayNode(r)) throw new Error('Expected a list');
  r.insert(0, 6);
  expect(root.find('/d')!.value).toBe(7);
});

it('restores the one former bucket when readers both enter and leave the row', () => {
  const number = { type: 'number' } as const;
  const r = {
    type: 'array',
    items: { type: 'object', properties: { x: number, y: number } },
  } as const;
  const row = (x: number) => ({ r: [{ x, y: x + 1 }] });
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        rows: { type: 'array', items: { type: 'object', properties: { r } } },
        a: { ...number, controls: { derived: '/rows/0/r/0/x + 1' } },
        b: { ...number, controls: { derived: '/rows/0/r/0/y + 1' } },
        c: { ...number, controls: { derived: '/rows/1/r/0/x + 1' } },
      },
    },
    defaultValue: { rows: [row(1), row(3)] },
  });
  const rows = root.find('/rows');
  if (!rows || !isArrayNode(rows)) throw new Error('Expected rows');
  const flush = positions.flushRebinds;
  let restored: (() => boolean) | undefined;
  const spy = vi
    .spyOn(positions, 'flushRebinds')
    .mockImplementation((state) => {
      const before = state.watch.map((buckets) => buckets?.get(0));
      flush(state);
      const slot = before.findIndex(
        (cells, id) =>
          cells?.length === 2 && state.watch[id]?.get(0)?.length === 1,
      );
      if (slot < 0) return;
      restored = () => state.watch[slot]?.get(0) === before[slot];
      throw new Error('stop after replacement');
    });
  try {
    expect(() => rows.insert(0, row(7))).toThrow('stop after replacement');
  } finally {
    spy.mockRestore();
  }
  expect(restored?.()).toBe(true);
  expect(root.outputValue).toMatchObject({ a: 2, b: 3, c: 4 });
  rows.insert(0, row(7));
  expect(root.outputValue).toMatchObject({ a: 8, b: 9, c: 2 });
});
