import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { replayCorpus } from './fixtures/defaultReplay/replayCorpus';
import type { ReplayScene } from './fixtures/defaultReplay/types';

/**
 * Proxies left unfrozen per scene: each is a local reading's per-view context (design section 4), whose handler
 * refuses preventExtensions. Everything else such a context returns (jsonSchema, parentJSONSchema, rootJSONSchema)
 * is the same object on each read and is frozen through it; parentValue, rootValue and the caller's context are
 * exempt as model values and class 4.
 */
const proxiesSkipped = new Map<string, number>([
  ["fields-entry template visible with an outer path", 0],
  ["fields-entry template readOnly with an outer path", 0],
  ["seeded empty-item array edits", 15],
  ["empty type intersection with a fill and an exit", 17],
  ["last selected default in declaration order", 0],
  ["guard failure during selected branch exit", 0],
  ["failed context condition retried after a write", 4],
  ["missing injection targets after a conflict", 2],
  ["one Solve splices retained runs with births and deaths", 12],
  ["publication order after a withdrawal and a return", 13],
  ["positive preorder width with a dormant publication interval", 6],
  ["a context gate returns the value read by an unrelated visibility flag", 1],
  ["a write returns a sibling value read by nested literal-star flags", 4],
  ["a returned array member supplies a remote read-only flag", 4],
  ["records below an object that is not live", 112],
  ["records holding inactive gated objects", 270],
  ["a cleared cyclic-default key marks a held formula", 0],
  ["an array trimmed to no output marks its unchanged tuple prefix", 4],
  ["array front insert over records with formulas and fields that are not live", 1283],
  ["array front insert after sixteen inserts elsewhere", 4495],
  ["array moves forwarding intervals out of predecessor order", 1452],
  ["equal-shape items swapped and moved with plain strings", 43],
  ["equal-shape items swapped and moved with a formula and a field that is not live", 101],
  ["equal-shape items swapped and moved with nested children that could be borrowed", 91],
  ["front insert beside a dormant field after a load", 14],
  ["front insert beside a dormant field after a strategy opening", 17],
  ["leaf writes visiting lifetimes in place among borrowed intervals", 433],
  ["a Solve that publishes nothing new followed by one that publishes", 190],
  ["a move followed by a discovery that opens fields over the moved order", 374],
  ["under loads, a kept dormant field and a virtual field sharing a path with a live one", 12],
  ["a slot retired and reissued at the tail between Solves", 336],
  ["a Solve borrowing nothing and one borrowing everything", 380],
  ["an unallocated dormant field followed by an allocated dormant one on one pointer under loads", 93],
  ["a live field followed by a kept one on one pointer under loads", 81],
  ["audit 2a: an unallocated dormant multi-type field, the pointer's only type winner, then a root write adding an item", 49],
  ["audit 2b: an allocated dormant multi-type field, the pointer's only type winner, then a root write adding an item", 61],
  ["audit 4: a terminal field inside a borrowed interval, then sibling writes", 37],
  ["audit 5: a dormant variant's child two levels deep changes in a borrowed record", 50],
  ["audit 6: three items with injections, one moved, then a sibling write", 35],
  ["a multi-type field given an object it cannot hold", 2],
  ["two gated oneOf branches active at once", 4],
  ["a record turning terminal under a root write that also edits the list", 38],
  ["a record turning terminal beside a list that grows", 24],
  ["raw terminal value replaced by an equal object", 35],
  ["two nodes sharing one model sub-object across a borrow", 58],
  ["a split-layout box rebuilt in a borrowed interval", 32],
  ["borrowedLoadStartAfterClosing", 91],
  ["an opening inside an array item", 43],
  ["two openings in one operation by one parent write", 78],
  ["a scope holding a dormant winner", 61],
  ["open, close, open", 82],
  ["a pointer claimed before the load start and dormant after", 74],
  ["a subtree reset beside an open box", 69],
  ["a dormant first occurrence owning terminal, then a live one owning nothing", 49],
  ["a kept terminal slot under a branch projection across three operations", 43],
  ["a dormant-only range after the load start", 43],
  ["audit 3: a box opened in an earlier operation, then another box opens", 73],
  ["an inactive value resolver receives the leaving object", 2],
  ["a validator guard receives the value object", 0],
  ["an insert shifts items whose readings are kept", 0],
  ["a removal shifts items whose readings are kept", 0],
  ["a move shifts items whose readings are kept", 0],
  ["a reissued slot after a removal and an insert at the same index", 0],
  ["a gate change on a kept reading", 0],
  ["a gate adds a property before an object sibling with nested children, then a write leaving it untouched", 5],
  ["an active property before an object sibling with nested children turns on, then a write leaving it untouched", 6],
  ["a branch with a property before an object sibling is selected, then a write leaving the sibling untouched", 12],
  ["a virtual group over a gated field before an object sibling, then a write leaving the sibling untouched", 6],
  ["an opened box whose default-filled field follows a borrowable sibling", 11],
  ["an opened box whose default-filled field precedes a borrowable sibling", 11],
]);

/** Readings each scene hands out as proxies (CheckpointReadings); each is frozen through its proxy. */
const readingProxies = new Map<string, number>([
  ["fields-entry template visible with an outer path", 80],
  ["fields-entry template readOnly with an outer path", 80],
  ["seeded empty-item array edits", 67],
  ["empty type intersection with a fill and an exit", 23],
  ["last selected default in declaration order", 25],
  ["guard failure during selected branch exit", 24],
  ["failed context condition retried after a write", 10],
  ["missing injection targets after a conflict", 12],
  ["one Solve splices retained runs with births and deaths", 14],
  ["publication order after a withdrawal and a return", 18],
  ["positive preorder width with a dormant publication interval", 8],
  ["a context gate returns the value read by an unrelated visibility flag", 10],
  ["a write returns a sibling value read by nested literal-star flags", 16],
  ["a returned array member supplies a remote read-only flag", 16],
  ["records below an object that is not live", 171],
  ["records holding inactive gated objects", 418],
  ["a cleared cyclic-default key marks a held formula", 12],
  ["an array trimmed to no output marks its unchanged tuple prefix", 8],
  ["array front insert over records with formulas and fields that are not live", 2332],
  ["array front insert after sixteen inserts elsewhere", 8199],
  ["array moves forwarding intervals out of predecessor order", 2639],
  ["equal-shape items swapped and moved with plain strings", 75],
  ["equal-shape items swapped and moved with a formula and a field that is not live", 194],
  ["equal-shape items swapped and moved with nested children that could be borrowed", 192],
  ["front insert beside a dormant field after a load", 23],
  ["front insert beside a dormant field after a strategy opening", 29],
  ["leaf writes visiting lifetimes in place among borrowed intervals", 633],
  ["a Solve that publishes nothing new followed by one that publishes", 275],
  ["a move followed by a discovery that opens fields over the moved order", 545],
  ["under loads, a kept dormant field and a virtual field sharing a path with a live one", 37],
  ["a slot retired and reissued at the tail between Solves", 489],
  ["a Solve borrowing nothing and one borrowing everything", 556],
  ["an unallocated dormant field followed by an allocated dormant one on one pointer under loads", 216],
  ["a live field followed by a kept one on one pointer under loads", 178],
  ["audit 2a: an unallocated dormant multi-type field, the pointer's only type winner, then a root write adding an item", 104],
  ["audit 2b: an allocated dormant multi-type field, the pointer's only type winner, then a root write adding an item", 125],
  ["audit 4: a terminal field inside a borrowed interval, then sibling writes", 111],
  ["audit 5: a dormant variant's child two levels deep changes in a borrowed record", 134],
  ["audit 6: three items with injections, one moved, then a sibling write", 105],
  ["a multi-type field given an object it cannot hold", 4],
  ["two gated oneOf branches active at once", 6],
  ["a record turning terminal under a root write that also edits the list", 66],
  ["a record turning terminal beside a list that grows", 42],
  ["raw terminal value replaced by an equal object", 105],
  ["two nodes sharing one model sub-object across a borrow", 122],
  ["a split-layout box rebuilt in a borrowed interval", 68],
  ["borrowedLoadStartAfterClosing", 116],
  ["an opening inside an array item", 86],
  ["two openings in one operation by one parent write", 141],
  ["a scope holding a dormant winner", 97],
  ["open, close, open", 140],
  ["a pointer claimed before the load start and dormant after", 123],
  ["a subtree reset beside an open box", 118],
  ["a dormant first occurrence owning terminal, then a live one owning nothing", 103],
  ["a kept terminal slot under a branch projection across three operations", 101],
  ["a dormant-only range after the load start", 82],
  ["audit 3: a box opened in an earlier operation, then another box opens", 170],
  ["an inactive value resolver receives the leaving object", 10],
  ["a validator guard receives the value object", 13],
  ["an insert shifts items whose readings are kept", 83],
  ["a removal shifts items whose readings are kept", 41],
  ["a move shifts items whose readings are kept", 46],
  ["a reissued slot after a removal and an insert at the same index", 63],
  ["a gate change on a kept reading", 9],
  ["a gate adds a property before an object sibling with nested children, then a write leaving it untouched", 35],
  ["an active property before an object sibling with nested children turns on, then a write leaving it untouched", 45],
  ["a branch with a property before an object sibling is selected, then a write leaving the sibling untouched", 48],
  ["a virtual group over a gated field before an object sibling, then a write leaving the sibling untouched", 51],
  ["an opened box whose default-filled field follows a borrowable sibling", 26],
  ["an opened box whose default-filled field precedes a borrowable sibling", 26],
]);

/**
 * Paths of frozen objects reachable from a model value or the caller's context: rule M1 never freezes them.
 * @param value - An output or the scene's context
 * @param path - Its label
 * @param seen - Objects already visited
 * @returns The paths of frozen objects
 */
function findFrozen(value: unknown, path: string, seen = new WeakSet<object>()): string[] {
  if (!value || typeof value !== 'object' || seen.has(value)) return [];
  seen.add(value);
  return [
    ...(Object.isFrozen(value) ? [path] : []),
    ...Reflect.ownKeys(value).flatMap((key) => findFrozen(Reflect.get(value, key), `${path}.${String(key)}`, seen)),
  ];
}

let builds: Promise<Awaited<ReturnType<typeof buildDefaultReplay>>[]> | undefined;

/**
 * Rule M1: a container reachable from a published view is never written after its Solve seals. The freeze run
 * freezes each sealed view's containers in a strict bundle, so a later write throws where the ESM product would;
 * its reports, errors and outputs must equal the compared (sloppy) run's. A local reading's context is a per-view
 * proxy and is left alone; what it returns is checked instead.
 */
it.each(replayCorpus.reachedView)('writes nothing after a seal in %s', async (name, scene) => {
  const [compared, strict] = await (builds ??= Promise.all([
    buildDefaultReplay('current'), buildDefaultReplay('current', undefined, true),
  ]));
  const expected = compared(scene);
  const { frozen } = strict(scene, undefined, { freeze: true });
  expect(frozen?.reports, `${name} · reports`).toStrictEqual(expected.reports);
  expect(frozen?.thrown, `${name} · thrown`).toStrictEqual(expected.thrown);
  expect(frozen?.operationErrors, `${name} · operation errors`).toStrictEqual(expected.operationErrors);
  expect(frozen?.outputs, `${name} · outputs`).toStrictEqual(expected.outputs);
  expect(frozen?.proxies.unfrozen, `${name} · proxied context properties neither per read nor frozen`).toStrictEqual([]);
  expect(frozen?.proxies.proxies, `${name} · proxies left unfrozen`).toBe(proxiesSkipped.get(name));
  expect(frozen?.proxies.behind, `${name} · containers behind a Map, Set or class instance`).toStrictEqual({});
  expect(frozen?.proxies.readingProxies, `${name} · readings frozen through their proxy`).toBe(readingProxies.get(name));
  expect([...findFrozen(scene.context, 'context'), ...(frozen?.outputs ?? []).flatMap((output, step) => findFrozen(output, `output ${step}`))],
    `${name} · frozen model values or caller context`).toStrictEqual([]);
  expect((frozen?.proxies.layoutSources ?? []).flatMap((source, index) => findFrozen(source, `layoutSource ${index}`)),
    `${name} · frozen split-field source values`).toStrictEqual([]);
}, 60_000);

/**
 * The smallest scene with a split field: `box` declares names and positions together, so its reading carries the raw
 * source as `layoutSource`, a model value that the freeze must leave writable. No corpus scene has one.
 */
const splitScene: ReplayScene = {
  schema: {
    type: 'object',
    properties: { box: { type: ['object', 'array'], properties: { a: { type: 'number' } }, items: { type: 'number' } } },
  },
  value: { box: { a: 1 } },
  operations: [{ kind: 'write', path: '/box/a', value: 2 }],
};

it('keeps a split field source value writable after a seal', async () => {
  const [compared, strict] = await (builds ??= Promise.all([
    buildDefaultReplay('current'), buildDefaultReplay('current', undefined, true),
  ]));
  const expected = compared(splitScene);
  const { frozen } = strict(splitScene, undefined, { freeze: true });
  expect(frozen?.outputs, 'outputs').toStrictEqual(expected.outputs);
  expect(frozen?.proxies.layoutSources.length, 'split-field source values met').toBeGreaterThan(0);
  expect((frozen?.proxies.layoutSources ?? []).flatMap((source, index) => findFrozen(source, `layoutSource ${index}`)),
    'frozen split-field source values').toStrictEqual([]);
}, 60_000);
