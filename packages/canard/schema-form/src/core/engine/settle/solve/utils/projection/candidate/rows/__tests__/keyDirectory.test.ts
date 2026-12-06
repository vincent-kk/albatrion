import { expect, it, vi } from 'vitest';

import { KeyDirectory } from '../KeyDirectory';
import { hashDirectoryKey } from '../utils/directory/hashDirectoryKey';
import { countExpectedDirectoryNodes } from './fixtures/countExpectedDirectoryNodes';
import { inspectKeyDirectory } from './fixtures/inspectKeyDirectory';

const observed = vi.hoisted(() => ({ builds: 0, copies: 0, hops: 0 }));
vi.mock('../utils/directory/createDirectoryNode', async (original) => {
  const actual = await original<typeof import('../utils/directory/createDirectoryNode')>();
  return {
    createDirectoryNode: (...args: Parameters<typeof actual.createDirectoryNode>) => {
      observed.builds++;
      return actual.createDirectoryNode(...args);
    },
  };
});
vi.mock('../utils/directory/copyDirectoryNode', async (original) => {
  const actual = await original<typeof import('../utils/directory/copyDirectoryNode')>();
  return {
    copyDirectoryNode: (...args: Parameters<typeof actual.copyDirectoryNode>) => {
      observed.copies++;
      return actual.copyDirectoryNode(...args);
    },
  };
});
vi.mock('../utils/directory/readDirectorySlot', async (original) => {
  const actual = await original<typeof import('../utils/directory/readDirectorySlot')>();
  return {
    readDirectorySlot: (...args: Parameters<typeof actual.readDirectorySlot>) => {
      observed.hops++;
      return actual.readDirectorySlot(...args);
    },
  };
});

const collision = ['/pair/ng99ui/1uqsro9', '/pair/14ew3on/uqahxa'] as const;
const low30 = ['/field/1uso5k1/85814t', '/field/144737s/1ra3o5e'] as const;

/** @param entries - First insertion order. @returns Its sealed directory. */
function build(entries: Iterable<readonly [string, number]>): KeyDirectory<number> {
  const editor = new KeyDirectory<number>().edit();
  for (const [key, value] of entries) editor.write(key, value);
  return editor.seal();
}

/** @param directory - Sealed directory. @param expected - Exact contents at this version. */
function assertContents(directory: KeyDirectory<number>, expected: Map<string, number>) {
  expect(directory.size).toBe(expected.size);
  expect(new Map(directory.entries())).toStrictEqual(expected);
  for (const [key, value] of expected) expect(directory.get(key)).toBe(value);
  expect(directory.get('/not-installed')).toBeUndefined();
}

/** @param directory - A sealed version. @param keys - Exact expected key set. */
function assertCounts(directory: KeyDirectory<number>, keys: readonly string[]) {
  const measured = inspectKeyDirectory(directory);
  const expected = countExpectedDirectoryNodes(keys);
  expect(measured.entries).toBe(keys.length);
  expect(measured.nodes).toBe(expected.nodes);
  expect(measured.slots).toBe(expected.slots);
  expect(measured.nodes).toBeLessThanOrEqual(1 + 6 * Math.floor(expected.distinct / 2));
  return measured;
}

it('sorts hash collisions, lifts a lone collision leaf and collapses a one-key list', () => {
  expect(hashDirectoryKey(collision[0])).toBe(hashDirectoryKey(collision[1]));
  const entries = new Map([[collision[0], 1], [collision[1], 2], ['/other/8', 3]]);
  const version = build(entries);
  expect(inspectKeyDirectory(version).nodes).toBeGreaterThan(1);
  inspectKeyDirectory(version, true);
  const edit = version.edit();
  edit.write('/other/8', undefined);
  const pair = edit.seal();
  assertContents(pair, new Map([[collision[0], 1], [collision[1], 2]]));
  expect([...pair.entries()].map(([key]) => key)).toStrictEqual([...collision].sort());
  expect(assertCounts(pair, collision).nodes).toBe(1);
  inspectKeyDirectory(pair, true);
  const removal = pair.edit();
  removal.write(collision[0], undefined);
  const single = removal.seal();
  expect(assertCounts(single, [collision[1]]).collisions).toBe(0);
  assertContents(single, new Map([[collision[1], 2]]));
  assertContents(version, entries);
});

it('uses all seven hops for separate hashes that share their low 30 bits', () => {
  const [a, b] = low30.map(hashDirectoryKey);
  expect(a & 0x3fffffff).toBe(b & 0x3fffffff);
  expect(a).not.toBe(b);
  observed.builds = 0;
  const version = build([[low30[0], 1], [low30[1], 2]]);
  expect(observed.builds).toBe(7);
  expect(inspectKeyDirectory(version)).toMatchObject({ nodes: 7, slots: 8, entries: 2 });
  const before = observed.hops;
  expect(version.get(low30[0])).toBe(1);
  expect(observed.hops - before).toBe(7);
  inspectKeyDirectory(version, true);
  const edit = version.edit();
  edit.write(low30[1], undefined);
  expect(assertCounts(edit.seal(), [low30[0]]).nodes).toBe(1);
  expect(version.get(low30[1])).toBe(2);
});

it('keeps a key prefix and a path nested 32 levels distinct', () => {
  const deep = '/level'.repeat(32);
  const contents = new Map([['', 0], ['/level', 1], ['/level/other', 2], [deep, 3], [deep + '/🧪', 4]]);
  const version = build(contents);
  assertCounts(version, [...contents.keys()]);
  assertContents(version, contents);
  expect(version.get('/level/')).toBeUndefined();
});

it('packs one remaining key after deleting 15 of 16 entries and removes the empty root', () => {
  const keys = Array.from({ length: 16 }, (_, index) => '/v' + index);
  const version = build(keys.map((key, index) => [key, index]));
  inspectKeyDirectory(version, true);
  const edit = version.edit();
  for (const key of keys.slice(0, 15)) edit.write(key, undefined);
  const last = edit.seal();
  expect(assertCounts(last, [keys[15]])).toMatchObject({ nodes: 1, slots: 1, entries: 1 });
  const final = last.edit();
  final.write(keys[15], undefined);
  expect(assertCounts(final.seal(), [])).toMatchObject({ nodes: 0, slots: 0, entries: 0, shape: undefined });
  expect(version.size).toBe(16);
});

it('allocates exactly the final nodes in either insert-only order', () => {
  const entries = [...low30, ...collision, '/other/8', '/other'].map((key, index) => [key, index] as const);
  const expected = countExpectedDirectoryNodes(entries.map(([key]) => key));
  observed.builds = 0;
  const forward = build(entries);
  expect(observed.builds).toBe(expected.nodes);
  observed.builds = 0;
  const backward = build([...entries].reverse());
  expect(observed.builds).toBe(expected.nodes);
  expect(inspectKeyDirectory(forward).shape).toStrictEqual(inspectKeyDirectory(backward).shape);
});

it('copies paths at most once in one editor and isolates a sealed version and two open editors', () => {
  const original = build([[low30[0], 1], [low30[1], 2]]);
  const { nodes } = inspectKeyDirectory(original, true);
  const left = original.edit();
  const right = original.edit();
  observed.copies = 0;
  for (let index = 0; index < 12; index++) left.write(low30[0], index);
  expect(observed.copies).toBe(nodes);
  right.write(low30[1], 80);
  left.write('/absent', undefined);
  expect(left.size).toBe(2);
  expect(right.get(low30[0])).toBe(1);
  const afterLeft = left.seal();
  const afterRight = right.seal();
  expect(() => left.write(low30[0], 20)).toThrow();
  expect(afterLeft.get(low30[0])).toBe(11);
  expect(afterLeft.get(low30[1])).toBe(2);
  expect(afterRight.get(low30[1])).toBe(80);
  expect(original.get(low30[1])).toBe(2);
});

it('matches a Map and the sorted survivor shape throughout seeded edit sequences', () => {
  const keys = [...collision, ...low30, '/other/8', ...Array.from({ length: 31 }, (_, i) => '/field/' + i)];
  for (let seed = 1; seed <= 8; seed++) {
    let state = seed;
    let actual = new KeyDirectory<number>();
    const expected = new Map<string, number>();
    for (let batch = 0; batch < 18; batch++) {
      const original = new Map(expected);
      const before = actual;
      const { nodes } = inspectKeyDirectory(before, true);
      const edit = before.edit();
      observed.copies = 0;
      for (let update = 0; update < 4; update++) {
        state = (Math.imul(1664525, state) + 1013904223) >>> 0;
        const key = keys[(state >>> 8) % keys.length];
        const value = (state >>> 20) % 3 === 0 ? undefined : state;
        edit.write(key, value);
        if (value === undefined) expected.delete(key);
        else expected.set(key, value);
        expect(edit.size).toBe(expected.size);
      }
      expect(observed.copies).toBeLessThanOrEqual(Math.min(4 * 7, nodes));
      actual = edit.seal();
      assertContents(before, original);
      assertContents(actual, expected);
      const keySet = [...expected.keys()].sort();
      const rebuilt = build(keySet.map((key) => [key, expected.get(key)!]));
      expect(assertCounts(actual, keySet).shape).toStrictEqual(inspectKeyDirectory(rebuilt).shape);
    }
  }
});

it.each([64, 256, 1_024, 4_096])('matches exact structure for scale-table pointer workloads at width %i', (width) => {
  const flat = ['', ...Array.from({ length: width }, (_, index) => '/v' + index)];
  // createSubtreeReset adds a scope with 16 numbered leaves to createFlatSchema.
  const reset = [...flat, '/scope', ...Array.from({ length: 16 }, (_, index) => '/scope/v' + index)];
  for (const [name, keys] of [['commit', flat], ['subtree-reset', reset]] as const) {
    const entries = keys.map((key, id) => [key, id] as const);
    const directory = build(entries);
    const { nodes, entries: count, slots, collisions, depth } = assertCounts(directory, keys);
    const rebuilt = build([...entries].sort(([left], [right]) => left < right ? -1 : 1));
    expect(inspectKeyDirectory(directory).shape).toStrictEqual(inspectKeyDirectory(rebuilt).shape);
    console.info('DIRECTORY_STRUCTURE', JSON.stringify({ name, width, keys: count, nodes, slots, collisions, depth }));
  }
});
