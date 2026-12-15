import { linkSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import { validateRecord } from './validate.mjs';

/** Validate first, then publish by a same-directory link that refuses to overwrite a record. */
export function writeRecord(path, record) {
  validateRecord(record);
  publishFile(path, JSON.stringify(record, null, 2) + '\n');
}

/** Publish output atomically without overwriting a previous run. */
export function publishFile(path, contents) {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = path + '.' + process.pid + '.tmp';
  writeFileSync(temporary, contents, {
    flag: 'wx',
  });
  try {
    linkSync(temporary, path);
  } finally {
    rmSync(temporary);
  }
}
