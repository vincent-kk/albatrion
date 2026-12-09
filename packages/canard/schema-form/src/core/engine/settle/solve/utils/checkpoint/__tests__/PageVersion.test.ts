import { expect, it } from 'vitest';

import { PageVersion } from '../PageVersion';

it('keeps earlier pages and untouched rows pinned while an editor changes a row', () => {
  const writer = new PageVersion<object>().edit();
  const untouched = {};
  const first = {};
  const next = {};
  writer.write(23, first);
  writer.write(1024, untouched);
  const before = writer.seal();
  writer.write(23, next);
  const after = writer.seal();
  writer.write(23, undefined);
  expect(before.read(23)).toBe(first);
  expect(after.read(23)).toBe(next);
  expect(writer.read(23)).toBeUndefined();
  expect(after.read(1024)).toBe(untouched);
  expect(after.read(1024 + 32 ** 3)).toBeUndefined();
});
