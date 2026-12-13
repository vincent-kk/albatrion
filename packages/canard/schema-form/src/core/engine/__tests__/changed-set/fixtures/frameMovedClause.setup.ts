import { readReachStart } from './claims/observeNotLiveReach';
import { mountForm } from './corpus/mountForm';
import type { CorpusScene } from './corpus/types';
import { requireAt, writeAt } from './corpus/writeAt';
import { fullWalkProbe } from './fullWalk/fullWalkProbe';
import { readPointer } from './journal/observeJournal';

/** The premise count of a run. */
export interface MovedCount {
  moved: number;
  children: number;
  unnamed: string[];
}

/** An occurrence of a published tree, as far as the count reads it. */
export interface Occurrence {
  readonly pointer: string;
  readonly children: readonly Occurrence[];
}

/** Every occurrence of a published tree at one pointer. */
export function findAt(root: Occurrence, pointer: string): Occurrence[] {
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
export function armMovedCount(count: MovedCount, where: () => string): void {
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

export const objectItems = {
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

export const nestedItems = {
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

export const threeItems = [
  { a: 'x', b: 1 },
  { a: 'y', b: 2 },
  { a: 'z', b: 3 },
];

/** Array scenes whose moved items list children: insert and remove at the front, a swap, nested arrays. */
export const arrayScenes: readonly CorpusScene[] = [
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
