import { linkSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import { validateRecord } from './validate.mjs';

/** Validate first, then publish by a same-directory link that refuses to overwrite a record. */
export function writeRecord(path, record) {
  validateRecord(record);
  mkdirSync(dirname(path), { recursive: true });
  const temporary = path + '.' + process.pid + '.tmp';
  writeFileSync(temporary, JSON.stringify(record, null, 2) + '\n', {
    flag: 'wx',
  });
  try {
    linkSync(temporary, path);
  } finally {
    rmSync(temporary);
  }
}
