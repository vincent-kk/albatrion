import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { replayCorpus } from './fixtures/defaultReplay/replayCorpus';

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
  ["a physical and a virtual field on one pointer under loads", 81],
  ["an unallocated dormant field followed by an allocated dormant one on one pointer under loads", 93],
  ["a dormant physical field sharing a pointer with a live virtual one under loads", 73],
  ["a live field followed by a kept one on one pointer under loads", 81],
  ["audit 1a: physical and virtual x on one pointer, the virtual output undefined, borrowed beside a list, then resets", 55],
  ["audit 1b: physical and virtual x on one pointer, the virtual output defined, borrowed beside a list, then resets", 55],
  ["audit 1c: a physical scalar x and a virtual x composing two fields publish different values, then resets", 81],
  ["audit 2a: an unallocated dormant multi-type field, the pointer's only type winner, then a root write adding an item", 49],
  ["audit 2b: an allocated dormant multi-type field, the pointer's only type winner, then a root write adding an item", 61],
  ["audit 4: a terminal field inside a borrowed interval, then sibling writes", 37],
  ["audit 5: a dormant variant's child two levels deep changes in a borrowed record", 50],
  ["audit 6: three items with injections, one moved, then a sibling write", 35],
  ["a multi-type field given an object it cannot hold", 2],
  ["two gated oneOf branches active at once", 4],
]);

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
}, 60_000);
