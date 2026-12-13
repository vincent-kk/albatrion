// Design 4 section 5 scene e: equal but new. Every model value of corpus K that is a new object
// is judged by the strict producing equality of sentence 4 (written in the test from the design
// text); the identity-only changes scene 1 lists outside the record must be strictly equal. The
// reviewer's value pairs and scenes 7.8 and 7.9 pin published identities, events and gate calls.
import { describe, expect, it, vi } from 'vitest';

import { createEqualityScenes } from './fixtures/equality/createEqualityScenes';
import { isSameProducedValue } from './fixtures/equality/isSameProducedValue';
import { runEqualityScene } from './fixtures/equality/runEqualityScene';
import { isScaleScene } from './fixtures/corpus/isScaleScene';
import { UNRECORDED, corpus, observe } from './fixtures/equalButNew.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

describe('new model values outside the record under the strict producing equality', () => {
  for (const scene of corpus.filter((scene) => !isScaleScene(scene)))
    it(`every unrecorded new model value is strictly equal in ${scene.name}`, async () => {
      expect((await observe(scene)).unrecorded).toEqual(
        UNRECORDED[scene.name] ?? [],
      );
    });
});

describe('the strict comparator on the reviewer value pairs', () => {
  it('separates what sentence 4 must keep apart', () => {
    const nullProto = Object.assign(Object.create(null), { a: 1 });
    // eslint-disable-next-line no-sparse-arrays
    const sparse = [, 1];
    expect({
      ab: isSameProducedValue({ a: 1, b: 2 }, { b: 2, a: 1 }),
      nullProto: isSameProducedValue(nullProto, { a: 1 }),
      zero: isSameProducedValue(-0, 0),
      nan: isSameProducedValue(NaN, NaN),
      sparse: isSameProducedValue(sparse, [undefined, 1]),
      undefinedKey: isSameProducedValue({ a: undefined }, {}),
      date: isSameProducedValue(new Date(1000), new Date(1000)),
      equal: isSameProducedValue({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] }),
    }).toEqual({
      ab: false,
      nullProto: false,
      zero: false,
      nan: true,
      sparse: false,
      undefinedKey: false,
      date: false,
      equal: true,
    });
  });
});

describe('published identities, events and gate calls', () => {
  for (const scene of createEqualityScenes())
    it(`pins ${scene.name}`, async () => {
      expect(await runEqualityScene(scene)).toEqual(PINNED[scene.name]);
    });
});

// Observed on the trunk: an equal formula result keeps the published object of /d and emits no
// event there, yet the gate reading /d is called again (its proof compares by identity); a
// reorder is a new object without an event at /d; -0 then 0 leaves /d at -0 while the root shows 0;
// NaN is never published; a null prototype is normalized on entry; [undefined,1] stays [hole,1];
// a Date is a new object with an event each time.
/** Per step: each observed pointer's value, identity against the step before, events; gate calls. */
const PINNED: Readonly<Record<string, readonly string[]>> = {
  '7.8 eight virtual groups after an unrelated write': [
    'load:  {other:"x",a:"1",b:"2"}; /g0 ["1","2"]; /g7 ["1","2"]; gate calls 1',
    '/other <- "y":  {other:"y",a:"1",b:"2"} new, events [8196]; /g0 ["1","2"] same, events []; /g7 ["1","2"] same, events []; gate calls 0',
  ],
  '7.9 derived object rebuilt with the same content': [
    'load:  {t:1,d:{k:1},r0:2,r1:2,r2:2,r3:2,r4:2,r5:2,r6:2,r7:2}; /d {k:1}; /r0 2; gate calls 1',
    '/t <- 2:  {t:2,d:{k:1},r0:2,r1:2,r2:2,r3:2,r4:2,r5:2,r6:2,r7:2} new, events [8196]; /d {k:1} same, events []; /r0 2 same, events []; gate calls 1',
  ],
  'derived {a,b} then {b,a}': [
    'load:  {t:1,d:{a:1,b:2}}; /d {a:1,b:2}; gate calls 1',
    '/t <- 2:  {t:2,d:{a:1,b:2}} new, events [8196]; /d {a:1,b:2} same, events []; gate calls 1',
    '/t <- 3:  {t:3,d:{b:2,a:1}} new, events [8196]; /d {b:2,a:1} new, events []; gate calls 1',
  ],
  'derived null-prototype object then a plain one': [
    'load:  {t:1,d:{a:1}}; /d {a:1}; gate calls 1',
    '/t <- 2:  {t:2,d:{a:1}} new, events [8196]; /d {a:1} same, events []; gate calls 1',
    '/t <- 3:  {t:3,d:{a:1}} new, events [8196]; /d {a:1} same, events []; gate calls 1',
  ],
  'derived -0 then +0': [
    'load:  {t:1,d:-0}; /d -0; gate calls 1',
    '/t <- 2:  {t:2,d:-0} new, events [8196]; /d -0 same, events []; gate calls 0',
    '/t <- 3:  {t:3,d:0} new, events [8196]; /d -0 same, events []; gate calls 1',
  ],
  'derived NaN then NaN': [
    'load:  {t:1}; /d undefined; gate calls 1',
    '/t <- 2:  {t:2} new, events [8196]; /d undefined same, events []; gate calls 0',
    '/t <- 3:  {t:3} new, events [8196]; /d undefined same, events []; gate calls 0',
  ],
  'derived sparse array then undefined entry': [
    'load:  {t:1,d:[hole,1]}; /d [hole,1]; gate calls 1',
    '/t <- 2:  {t:2,d:[hole,1]} new, events [8196]; /d [hole,1] same, events []; gate calls 1',
    '/t <- 3:  {t:3,d:[hole,1]} new, events [8196]; /d [hole,1] same, events []; gate calls 1',
  ],
  'derived {a:undefined} then {}': [
    'load:  {t:1,d:{a:undefined}}; /d {a:undefined}; gate calls 1',
    '/t <- 2:  {t:2,d:{a:undefined}} new, events [8196]; /d {a:undefined} same, events []; gate calls 1',
    '/t <- 3:  {t:3} new, events [8196]; /d {} new, events [8196]; gate calls 1',
  ],
  'derived Date(1000) then Date(1000)': [
    'load:  {t:1,d:Date(1000)}; /d Date(1000); gate calls 1',
    '/t <- 2:  {t:2,d:Date(1000)} new, events [8196]; /d Date(1000) new, events [8196]; gate calls 1',
    '/t <- 3:  {t:3,d:Date(1000)} new, events [8196]; /d Date(1000) new, events [8196]; gate calls 1',
  ],
  'derived 1,000 objects rebuilt with the same content': [
    'load:  {t:1,d:array(1000)}; /d array(1000); gate calls 1',
    '/t <- 2:  {t:2,d:array(1000)} new, events [8196]; /d array(1000) same, events []; gate calls 1',
    '/t <- 3:  {t:3,d:array(1000)} new, events [8196]; /d array(1000) same, events []; gate calls 1',
  ],
};
