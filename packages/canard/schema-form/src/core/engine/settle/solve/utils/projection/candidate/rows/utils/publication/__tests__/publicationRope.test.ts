import { expect, it } from 'vitest';

import type { InstanceId } from '../../../../../../../../types/address';
import { buildPublication } from '../buildPublication';
import { createPublicationGap } from '../createPublicationGap';
import { joinPublication } from '../joinPublication';
import type { PublicationNode } from '../PublicationNode';
import { publicationSize } from '../publicationSize';
import { publicationWidth } from '../publicationWidth';
import { readPublicationAt } from '../readPublicationAt';
import { readPublicationFirst } from '../readPublicationFirst';
import { readPublicationRange } from '../readPublicationRange';
import { slicePublication } from '../slicePublication';

type Entry = InstanceId | undefined;

/** @param node - Rope under test. @returns Its entries by position, holes as undefined. */
function readEntries(node: PublicationNode | undefined): Entry[] {
  return Array.from({ length: publicationWidth(node) }, (_, position) => readPublicationAt(node, position));
}

/** @param entries - Positions in order, holes as undefined. @returns A rope built from runs of leaves and gaps. */
function buildEntries(entries: readonly Entry[]): PublicationNode | undefined {
  let node: PublicationNode | undefined;
  for (const entry of entries)
    node = joinPublication(node, entry === undefined ? createPublicationGap(1) : entry);
  return node;
}

/**
 * Check every summary of a rope against its plain model.
 * @param node - Rope under test
 * @param model - Expected entries by position
 * @param label - Failure context
 * @returns Nothing. Throws through expect on the first difference.
 */
function expectRope(node: PublicationNode | undefined, model: readonly Entry[], label: string): void {
  const occupied = model.filter((entry): entry is InstanceId => entry !== undefined);
  expect(publicationWidth(node), label).toBe(model.length);
  expect(publicationSize(node), label).toBe(occupied.length);
  expect(readEntries(node), label).toEqual(model);
  expect([...readPublicationRange(node, 0, model.length)], label).toEqual(occupied);
  expect(readPublicationFirst(node), label).toBe(occupied[0]);
}

it('indexes leaves and gap leaves by position while size counts only lifetimes', () => {
  const node = joinPublication(joinPublication(4, createPublicationGap(3)), buildPublication([7, 9]));
  expectRope(node, [4, undefined, undefined, undefined, 7, 9], 'mixed');
  expect(readPublicationAt(node, -1)).toBeUndefined();
  expect(readPublicationAt(node, 6)).toBeUndefined();
  expectRope(createPublicationGap(2), [undefined, undefined], 'gap alone');
  expectRope(undefined, [], 'empty');
});

it('keeps width, size, order and holes through slices, a slice of a slice and joins', () => {
  const model: Entry[] = [1, undefined, 2, 3, undefined, undefined, 4, 5, undefined, 6];
  const node = buildEntries(model);
  expectRope(node, model, 'built');
  const middle = slicePublication(node, 1, 8);
  expectRope(middle, model.slice(1, 8), 'slice');
  expectRope(slicePublication(middle, 3, 5), model.slice(4, 6), 'slice inside a gap run');
  expectRope(slicePublication(middle, 1, 6), model.slice(2, 7), 'slice of a slice');
  expectRope(joinPublication(slicePublication(node, 0, 3), slicePublication(node, 3, 10)), model, 'rejoined');
  expectRope(joinPublication(node, slicePublication(node, 4, 4)), model, 'joined to an empty piece');
  expectRope(joinPublication(undefined, node), model, 'empty joined to a rope');
});

it('reads a gap-free rope exactly as a rank-ordered publication', () => {
  const values = Array.from({ length: 37 }, (_, ordinal) => ordinal * 3);
  const node = buildPublication(values);
  expectRope(node, values, 'gap-free');
  expect([...readPublicationRange(node, 5, 20)]).toEqual(values.slice(5, 20));
  expectRope(slicePublication(node, 5, 20), values.slice(5, 20), 'gap-free slice');
});

it('keeps every position through 2,000 random slices, joins, appends and gaps', () => {
  let seed = 0x5eed1234;
  const random = (bound: number) => {
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return (((value ^ (value >>> 14)) >>> 0) % bound);
  };
  let node: PublicationNode | undefined;
  let model: Entry[] = [];
  let next = 0;
  for (let step = 0; step < 2_000; step++) {
    const width = model.length;
    const a = random(width + 1);
    const b = a + random(width - a + 1);
    const operation = width > 240 ? 4 : random(6);
    if (operation === 0) {
      node = joinPublication(node, next);
      model.push(next++);
    } else if (operation === 1) {
      const gap = 1 + random(3);
      node = joinPublication(node, createPublicationGap(gap));
      model.push(...Array.from({ length: gap }, () => undefined));
    } else if (operation === 2) {
      const values = Array.from({ length: 1 + random(9) }, () => next++);
      node = joinPublication(buildPublication(values), node);
      model = [...values, ...model];
    } else if (operation === 3) {
      node = joinPublication(node, slicePublication(node, a, b));
      model = [...model, ...model.slice(a, b)];
    } else if (operation === 4) {
      node = joinPublication(slicePublication(node, 0, a), slicePublication(node, b, width));
      model = [...model.slice(0, a), ...model.slice(b)];
    } else {
      const piece = slicePublication(node, a, b);
      const rest = joinPublication(slicePublication(node, 0, a), slicePublication(node, b, width));
      const at = random(width - (b - a) + 1);
      node = joinPublication(joinPublication(slicePublication(rest, 0, at), piece),
        slicePublication(rest, at, publicationWidth(rest)));
      const remaining = [...model.slice(0, a), ...model.slice(b)];
      model = [...remaining.slice(0, at), ...model.slice(a, b), ...remaining.slice(at)];
    }
    expectRope(node, model, `step ${step}`);
    if (step % 97 === 0) {
      const start = random(model.length + 1);
      const end = start + random(model.length - start + 1);
      expectRope(slicePublication(node, start, end), model.slice(start, end), `step ${step} slice`);
    }
  }
});
