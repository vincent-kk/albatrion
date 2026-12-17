import { expect, it } from 'vitest';

import { equals } from '../equals';
import { stableEquals } from '../utils/stableEquals';

it.each([equals, stableEquals])(
  'reads each pair once across the local and indexed slots during reentry',
  (compare) => {
    const reads: number[] = [];
    const children = Array.from({ length: 4 }, (_, index) => ({
      get value() {
        reads.push(index);
        if (index === 3)
          for (let i = 0; i < 150; i++)
            compare([{}, {}, {}, {}], [{}, {}, {}, {}]);
        return index;
      },
    }));
    const counterparts = children.map((_, value) => ({ value }));
    const repeat = (items: object[]) => [...items, ...items.slice().reverse()];
    const left = repeat(children);
    const right = repeat(counterparts);

    expect(compare(left, right)).toBe(true);
    expect(compare(left, right)).toBe(true);
    expect(reads).toEqual([0, 1, 2, 3, 0, 1, 2, 3]);
  },
);

it.each([equals, stableEquals])(
  'keeps visited pairs local through reentrant comparisons and later mutations',
  (compare) => {
    const reads: string[] = [];
    const leaf = (name: string) => ({
      value: 1,
      get child() {
        reads.push(name);
        return this;
      },
    });
    const left = leaf('left');
    const right = leaf('right');
    const alternative = leaf('alternative');
    const wide = () => Array.from({ length: 300 }, (_, index) => ({ index }));
    const nested = {
      get value() {
        return compare(wide(), wide());
      },
    };
    const first = [{}, left, nested, left, left, left];
    const second = [
      {},
      right,
      { value: true },
      alternative,
      right,
      alternative,
    ];
    expect(compare(first, second)).toBe(true);
    expect(reads).toEqual(['left', 'right', 'left', 'alternative']);
    alternative.value = 2;
    expect(compare(first, second)).toBe(false);
  },
);

it.each([equals, stableEquals])(
  'checks every distinct counterpart beyond the small graph index',
  (compare) => {
    const left = { value: 1 };
    const right = { value: 1 };
    const other = { value: 1 };
    const prefix = () => Array.from({ length: 300 }, () => ({}));
    const first = [...prefix(), left, left, left, left];
    const second = [...prefix(), right, other, right, other];
    expect(compare(first, second)).toBe(true);
    other.value++;
    expect(compare(first, second)).toBe(false);
  },
);

it.each([equals, stableEquals])(
  'retains an outer pair across reentrant comparisons that fill the index',
  (compare) => {
    let reads = 0;
    const shared = {
      get value() {
        reads++;
        return 1;
      },
    };
    const first = [
      {},
      shared,
      {
        get value() {
          if (reads > 1)
            for (let index = 0; index < 150; index++)
              compare([{}, {}], [{}, {}]);
          return 1;
        },
      },
      shared,
    ];
    const leaf = { value: 1 };
    const second = [{}, leaf, { value: 1 }, leaf];
    expect(compare(first, second)).toBe(true);
    expect(compare(first, second)).toBe(true);
    expect(reads).toBe(2);
  },
);
