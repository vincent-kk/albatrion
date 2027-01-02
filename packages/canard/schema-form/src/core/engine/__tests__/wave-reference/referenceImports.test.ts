import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, it } from 'vitest';

it('imports nothing from the engine it judges', () => {
  const directory = resolve(__dirname);
  const outside = readdirSync(directory)
    .filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'))
    .flatMap((name) =>
      [
        ...readFileSync(resolve(directory, name), 'utf8').matchAll(
          /from '([^']+)'/g,
        ),
      ].map(([, source]) => name + ' ' + source),
    )
    .filter((line) => !/ \.\/[\w]+$/.test(line));
  expect(outside).toEqual([]);
});
