import { readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, it } from 'vitest';

import { BOUNDARY_TABLE, readModelAnswers } from './fixtures/modelAnswers';

/** The remote refuses a file above 100 MB and history is not rewritten, so one such commit would lock the branch. */
const LARGEST_FILE = 20_000_000;
const FILES = readdirSync(BOUNDARY_TABLE);

it('holds in each file of the boundary table the forms of its own origin, each name once', () => {
  const misplaced: string[] = [];
  const names: string[] = [];
  for (const file of FILES)
    for (const { name } of readModelAnswers(resolve(BOUNDARY_TABLE, file))) {
      names.push(String(name));
      if (`${String(name).split('/')[0]}.jsonl` !== file)
        misplaced.push(`${name} in ${file}`);
    }
  expect(misplaced).toEqual([]);
  expect(new Set(names).size).toBe(names.length);
  expect(names.length).toBeGreaterThanOrEqual(68_038);
});

it('keeps every file of the boundary table far below what the remote takes', () => {
  expect(
    FILES.filter((file) => statSync(resolve(BOUNDARY_TABLE, file)).size > LARGEST_FILE),
  ).toEqual([]);
});
