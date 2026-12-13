// The ten runnable scenes of the second review of design 3
// (review-design-reuse-recurrence-3-agy-answer.md, section 7; items 1 and 2 are its section 6
// scenes). Each case pins the trunk values the claim names, or the trunk fact a claim about a
// future design depends on; the title states whether the run confirms the claim.
import { expect, it, vi } from 'vitest';

import { reviewerScenes } from './fixtures/reviewer/reviewerScenes';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

/** Observed trunk values and the verdict on the reviewer's claim, by scene. */
const EXPECTED: Readonly<
  Record<string, { readonly verdict: string; readonly facts: object }>
> = {
  '7.1 departure inactiveValue reads context.rootValue (section 6 item 2)': {
    verdict:
      "confirms the full walk gives a = '2'; the projector recomputes /a after b <- 2",
    facts: {
      committedAContextRootValueBAfterB2: 2,
      aRecordedInTheSolveOfB2: true,
      rootValueAfterOnFalse: { on: false, b: 2 },
      aValueAfterOnTrue: '2',
    },
  },
  '7.2 terminalSource of a closed branch (section 6 item 1)': {
    verdict:
      'confirms a committed terminalSource a fresh Solve lacks; the next operation drops it',
    facts: {
      afterClose: { committed: { value: { k: 'a' } }, fresh: 'absent' },
      afterUnrelated: { committed: 'absent', fresh: 'absent' },
      rootValue: { on: true, c: { k: 'a' }, other: 'y' },
    },
  },
  '7.3 empty array item after type narrowing': {
    verdict:
      'does not show the claimed case: the loaded item source is already null',
    facts: {
      itemSourceAfterLoad: { hasValue: true, value: null },
      itemSourceAfterNarrow: { hasValue: true, value: null },
      itemTypesAfterNarrow: ['string'],
      arrValueAfterNarrow: [null],
    },
  },
  "7.4 child order of properties b, '10', '2'": {
    verdict:
      'refutes the claim: rank follows the JavaScript key order 2, 10, b, and so do the children',
    facts: {
      authoredKeyOrder: ['2', '10', 'b'],
      children: ['2', '10', 'b'],
      ranks: [
        ['/b', [2]],
        ['/10', [1]],
        ['/2', [0]],
      ],
      viewFieldOrder: ['', '/2', '/10', '/b'],
    },
  },
  '7.5 virtual group children change while its tuple does not': {
    verdict:
      'confirms an unchanged tuple with changed children; the group is recomputed and its value is a new array',
    facts: {
      before: { value: [undefined, 'y'], children: ['b'] },
      after: { value: [undefined, 'y'], children: ['a', 'b'] },
      pairReadingValueIdentical: false,
      pairRecordedInTheSolve: true,
    },
  },
  '7.6 departing list with an item child inactive before departure': {
    verdict: "confirms the full walk restores list[0].b = '2'",
    facts: {
      values: [
        {
          write: '/inner <- false',
          root: { outer: true, inner: false, list: [{ a: '1' }] },
        },
        { write: '/outer <- false', root: { outer: false, inner: false } },
        {
          write: '/outer <- true',
          root: { outer: true, inner: false, list: [{}] },
        },
        {
          write: '/inner <- true',
          root: { outer: true, inner: true, list: [{ b: '2' }] },
        },
      ],
      listItemB: '2',
    },
  },
  '7.7 derived inside an opening scope': {
    verdict:
      'records b = init after the opening; the claim names no expected value',
    facts: {
      afterLoad: { open: false },
      afterOpen: { open: true, box: { a: 'd', b: 'init' } },
      b: 'init',
    },
  },
  '7.8 eight virtual groups after an unrelated write': {
    verdict:
      'confirms every group gets a new tuple and is recomputed after an unrelated write',
    facts: {
      groups: 8,
      groupValuesNotIdentical: 8,
      groupsRecorded: 8,
      recorded: [
        '',
        '/g0',
        '/g1',
        '/g2',
        '/g3',
        '/g4',
        '/g5',
        '/g6',
        '/g7',
        '/other',
      ],
    },
  },
  '7.9 derived object rebuilt with the same content': {
    verdict:
      'confirms a new object of equal content and all eight readers recomputed',
    facts: {
      dValueIdentical: false,
      dValue: { k: 1 },
      readersRecorded: 8,
      rootValue: {
        t: 2,
        d: { k: 1 },
        r0: 2,
        r1: 2,
        r2: 2,
        r3: 2,
        r4: 2,
        r5: 2,
        r6: 2,
        r7: 2,
      },
    },
  },
  '7.10 memory of a detached resetInteraction predicate': {
    verdict:
      'refutes the claim: the lifetime holds no memory entry at any point, and revival keeps its identity',
    facts: {
      afterLoad: 'no memory',
      afterDeparture: 'no memory',
      afterRevival: 'no memory',
      revivedInstanceIsNew: false,
    },
  },
};

for (const [name, run] of Object.entries(reviewerScenes)) {
  const expected = EXPECTED[name];
  it(`reviewer scene ${name}: ${expected.verdict}`, async () => {
    expect(await run()).toEqual(expected.facts);
  });
}

it('pins every reviewer scene', () => {
  expect(Object.keys(EXPECTED)).toEqual(Object.keys(reviewerScenes));
});
