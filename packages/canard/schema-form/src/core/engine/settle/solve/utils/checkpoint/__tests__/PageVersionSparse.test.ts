import { expect, it } from 'vitest';

import { readOccupiedPageCounts } from '../../../__tests__/fixtures/readOccupiedPageCounts';
import { PageVersion } from '../PageVersion';

it('ignores missing deletes and drops compressed spines without invalidating sealed reads', () => {
  let selected = new PageVersion<number>();
  const samples = [];
  for (let edit = 1; edit <= 4096; edit++) {
    const writer = selected.edit();
    const address = 32 ** 7 + edit * 32;
    writer.write(0, 1);
    writer.write(address, undefined);
    expect(writer.read(address)).toBeUndefined();
    writer.write(address, edit);
    const previous = writer.seal();
    expect(writer.read(address)).toBe(edit);
    writer.write(address, undefined);
    expect(writer.read(address)).toBeUndefined();
    expect(previous.read(address)).toBe(edit);
    selected = writer.seal();
    if ([1, 16, 256, 4096].includes(edit))
      samples.push(readOccupiedPageCounts(Reflect.get(selected, '__root__')));
  }
  console.info('PAGE_PUSH_POP', JSON.stringify(samples));
  expect(samples).toEqual(Array.from({ length: 4 }, () => ({ pages: 1, cells: 1, height: 1 })));
});
