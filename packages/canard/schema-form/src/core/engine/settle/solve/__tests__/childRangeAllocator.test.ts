import { expect, it } from 'vitest';

import { PageVersion } from '../utils/checkpoint/PageVersion';
import { ChildRangeAllocator } from '../utils/projection/candidate/rows/ChildRangeAllocator';
import { readOccupiedPageCounts } from './fixtures/readOccupiedPageCounts';

it('keeps scattered child-directory vacancies reusable through repeated withdrawals', () => {
  let allocator = new ChildRangeAllocator();
  let pages = new PageVersion<number>().edit();
  const addresses = Array.from({ length: 129 }, (_, index) => {
    const start = allocator.take(2);
    pages.write(start, index);
    pages.write(start + 1, index);
    return start;
  });
  const samples = [];
  for (let repetition = 1; repetition <= 256; repetition++) {
    for (const start of addresses.filter((_, index) => index % 2 === 1)) {
      pages.write(start, undefined);
      pages.write(start + 1, undefined);
      allocator.release(start, 2);
    }
    const version = pages.seal();
    const extent = allocator.seal();
    let reads = 0;
    const visited = new WeakSet();
    const watch = <Value>(value: Value): Value => {
      if (value === null || typeof value !== 'object') return value;
      return new Proxy(value, {
        get(target, key, receiver) {
          if (key === 'start' || key === 'maximumWidth') {
            if (!visited.has(target)) reads++;
            visited.add(target);
          }
          return watch(Reflect.get(target, key, receiver));
        },
      });
    };
    if (repetition === 1 || repetition === 16 || repetition === 256) {
      const probe = new ChildRangeAllocator({ ...extent, gaps: watch(extent.gaps) });
      expect(probe.take(3)).toBe(258);
      const retained = readOccupiedPageCounts(Reflect.get(version, '__root__'));
      const countGaps = (value: unknown): number => {
        if (!value || typeof value !== 'object') return 0;
        if (Array.isArray(value)) return value.length;
        return 1 + countGaps(Reflect.get(value, 'left')) + countGaps(Reflect.get(value, 'right'));
      };
      samples.push({ ...retained, gaps: countGaps(extent.gaps), reads });
    }
    pages = version.edit();
    allocator = new ChildRangeAllocator(extent);
    for (const start of addresses.filter((_, index) => index % 2 === 1)) {
      expect(allocator.take(2)).toBe(start);
      pages.write(start, 1);
      pages.write(start + 1, 1);
    }
  }
  console.info('SCATTERED_CHILD_RANGES', JSON.stringify(samples));
  expect(samples).toEqual([samples[0], samples[0], samples[0]]);
  expect(samples[0]).toMatchObject({ cells: 130, gaps: 64 });
  expect(samples[0]?.reads).toBeGreaterThan(0);
  expect(samples[0]?.reads).toBeLessThanOrEqual(8);
});

it('retains first-fit positions when holes are merged, split and removed from the suffix', () => {
  const allocator = new ChildRangeAllocator();
  expect(allocator.take(30)).toBe(0);
  allocator.release(2, 2);
  allocator.release(12, 5);
  allocator.release(17, 4);
  allocator.release(23, 7);
  const before = allocator.seal();
  const current = new ChildRangeAllocator(before);
  expect(current.take(8)).toBe(12);
  expect(current.take(1)).toBe(2);
  expect(current.take(1)).toBe(3);
  expect(current.take(2)).toBe(23);
  expect(new ChildRangeAllocator(before).take(9)).toBe(12);
});
