// The premise that lets the view reach the children of a moved occurrence by the journal alone: at
// every occurrence whose held reading sits at another pointer (an array item moved by a list edit),
// the journal names every child. Counted over the scene families and the scale row
// array-front-insert: `moved` is how many such occurrences the walk met, `children` how many children
// they list, `unnamed` the children whose pointer J does not name, by itself or through a pointer
// below it.
import { describe, expect, it, vi } from 'vitest';

import { prepareScenario } from '../scale-table/fixtures/scenarios/prepareScenario';
import { scenarios } from '../scale-table/fixtures/scenarios/scenarios';
import { sourceEngine } from '../scale-table/fixtures/sourceEngine';
import { createFailureScenes } from './fixtures/claims/createFailureScenes';
import { createNotLiveScenes } from './fixtures/claims/createNotLiveScenes';
import { createPresenceScenes } from './fixtures/claims/createPresenceScenes';
import { createProverScenes } from './fixtures/claims/createProverScenes';
import { createRuleReadingScenes } from './fixtures/claims/createRuleReadingScenes';
import { readReachStart } from './fixtures/claims/observeNotLiveReach';
import { createCorpus } from './fixtures/corpus/createCorpus';
import { mountForm } from './fixtures/corpus/mountForm';
import { runScene } from './fixtures/corpus/runScene';
import type { CorpusScene } from './fixtures/corpus/types';
import { requireAt, writeAt } from './fixtures/corpus/writeAt';
import { createFindingScenes } from './fixtures/fullWalk/createFindingScenes';
import { createOtherFamilyScenes } from './fixtures/fullWalk/createOtherFamilyScenes';
import { createViewScenes } from './fixtures/fullWalk/createViewScenes';
import { disarmFullWalkProbe, fullWalkProbe } from './fixtures/fullWalk/fullWalkProbe';
import { readPointer } from './fixtures/journal/observeJournal';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

/** The premise count of a run. */
interface MovedCount {
  moved: number;
  children: number;
  unnamed: string[];
}

/** An occurrence of a published tree, as far as the count reads it. */
interface Occurrence {
  readonly pointer: string;
  readonly children: readonly Occurrence[];
}

/** Every occurrence of a published tree at one pointer. */
function findAt(root: Occurrence, pointer: string): Occurrence[] {
  const found: Occurrence[] = [];
  const stack = [root];
  for (let field = stack.pop(); field; field = stack.pop()) {
    if (field.pointer === pointer) found.push(field);
    else if (pointer.startsWith(`${field.pointer}/`) || field.pointer === '') stack.push(...field.children);
  }
  return found;
}

/**
 * Arm the probe: J is read at each view's start; after the walk, each live frame whose lifetime the
 * preceding view holds at another data path is a moved occurrence (held only with a journal, as the
 * view holds), and every child of it is checked against J.
 * @param count - Receives the counts
 * @param where - Names the running Solve
 */
function armMovedCount(count: MovedCount, where: () => string): void {
  let named: ReadonlySet<string> = new Set();
  fullWalkProbe.runsFrozenWalk = false;
  fullWalkProbe.onViewStart = (call) => {
    named = readReachStart(call).named;
  };
  fullWalkProbe.onView = (call) => {
    const held = call.journal ? call.input.canonicalBindings?.previous?.fields : undefined;
    const pointers: string[] = [];
    for (const frame of call.frames) {
      const lifetime = frame.sourceInstance ?? frame.bindingAtTake;
      const reading = frame.isLive && lifetime !== undefined ? held?.get(lifetime) : undefined;
      if (reading && readPointer(reading) !== frame.pointer) pointers.push(frame.pointer);
    }
    const isNamed = (pointer: string) => {
      if (named.has(pointer)) return true;
      for (const target of named) if (target.startsWith(`${pointer}/`)) return true;
      return false;
    };
    for (const pointer of pointers) {
      count.moved++;
      for (const field of findAt(call.solution.root, pointer))
        for (const child of field.children) {
          count.children++;
          if (!isNamed(child.pointer)) count.unnamed.push(`${where()} ${pointer} -> ${child.pointer}`);
        }
    }
  };
}

const objectItems = {
  type: 'object',
  properties: {
    list: {
      type: 'array',
      items: {
        type: 'object',
        properties: { a: { type: 'string' }, b: { type: 'number' } },
      },
    },
  },
} as const;

const nestedItems = {
  type: 'object',
  properties: {
    outer: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          inner: {
            type: 'array',
            items: { type: 'object', properties: { v: { type: 'number' } } },
          },
        },
      },
    },
  },
} as const;

const threeItems = [
  { a: 'x', b: 1 },
  { a: 'y', b: 2 },
  { a: 'z', b: 3 },
];

/** Array scenes whose moved items list children: insert and remove at the front, a swap, nested arrays. */
const arrayScenes: readonly CorpusScene[] = [
  {
    name: 'M1 object items, insert at the front twice',
    mount: () => mountForm(objectItems, { list: threeItems }),
    steps: [
      ['insert 0', (root) => void requireAt(root, '/list').insert?.(0, { a: 'w', b: 0 })],
      ['insert 0 again', (root) => void requireAt(root, '/list').insert?.(0, { a: 'v', b: -1 })],
    ],
  },
  {
    name: 'M2 object items, remove at the front, then push',
    mount: () => mountForm(objectItems, { list: threeItems }),
    steps: [
      ['remove 0', (root) => void requireAt(root, '/list').remove?.(0)],
      ['push', (root) => void requireAt(root, '/list').push?.({ a: 'q', b: 9 })],
    ],
  },
  {
    name: 'M3 object items swapped by a whole write',
    mount: () => mountForm(objectItems, { list: threeItems }),
    steps: [writeAt('/list', [threeItems[2], threeItems[1], threeItems[0]])],
  },
  {
    name: 'M4 nested arrays, insert at the front of the outer and the inner list',
    mount: () =>
      mountForm(nestedItems, {
        outer: [
          { name: 'p', inner: [{ v: 1 }, { v: 2 }] },
          { name: 'q', inner: [{ v: 3 }] },
        ],
      }),
    steps: [
      ['outer insert 0', (root) => void requireAt(root, '/outer').insert?.(0, { name: 'o', inner: [{ v: 0 }] })],
      ['inner insert 0', (root) => void requireAt(root, '/outer/1/inner').insert?.(0, { v: 7 })],
      ['outer remove 0', (root) => void requireAt(root, '/outer').remove?.(0)],
    ],
  },
];

describe('a moved occurrence: the journal names every child the frame rule would force', () => {
  const families: Readonly<Record<string, () => readonly CorpusScene[]>> = {
    K: createCorpus,
    view: createViewScenes,
    otherFamily: () => createOtherFamilyScenes([]),
    finding: () => Object.values(createFindingScenes()),
    prover: () => Object.values(createProverScenes()).map(({ scene }) => scene),
    failure: () => Object.values(createFailureScenes()),
    notLive: () => Object.values(createNotLiveScenes()),
    ruleReading: () => Object.values(createRuleReadingScenes()),
    presence: () => Object.values(createPresenceScenes()),
    arrays: () => arrayScenes,
  };
  /** Moved occurrences met per family and the children they list, by measurement. */
  const MOVED: Readonly<Record<string, { moved: number; children: number }>> = {
    K: { moved: 22, children: 0 },
    view: { moved: 2, children: 0 },
    otherFamily: { moved: 2, children: 1 },
    finding: { moved: 0, children: 0 },
    prover: { moved: 0, children: 0 },
    failure: { moved: 0, children: 0 },
    notLive: { moved: 0, children: 0 },
    ruleReading: { moved: 0, children: 0 },
    presence: { moved: 0, children: 0 },
    arrays: { moved: 57, children: 42 },
  };

  it.each(Object.keys(families))('family %s', async (family) => {
    const count: MovedCount = { moved: 0, children: 0, unnamed: [] };
    let where = '';
    armMovedCount(count, () => where);
    try {
      for (const scene of families[family]())
        await runScene(scene, (step) => {
          where = `${scene.name} ${step}`;
        });
    } finally {
      disarmFullWalkProbe();
    }
    expect(count.unnamed).toEqual([]);
    expect({ moved: count.moved, children: count.children }).toEqual(MOVED[family]);
  }, 120_000);

  it('scale array-front-insert at 64, 256 and 1,024', () => {
    const observed: Record<number, MovedCount> = {};
    for (const size of [64, 256, 1024]) {
      const count: MovedCount = { moved: 0, children: 0, unnamed: [] };
      armMovedCount(count, () => `array-front-insert ${size}`);
      try {
        prepareScenario(scenarios['array-front-insert'](size), sourceEngine)();
      } finally {
        disarmFullWalkProbe();
      }
      observed[size] = count;
    }
    // The row's items are leaves: it pins the moved occurrences, the array scenes above pin children.
    const row = { moved: 16, children: 0, unnamed: [] };
    expect(observed).toEqual({ 64: row, 256: row, 1024: row });
  }, 300_000);
});
