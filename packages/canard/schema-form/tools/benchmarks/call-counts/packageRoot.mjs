import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The schema-form package directory, resolved independently of the caller's cwd. */
export const packageRoot = dirname(
  fileURLToPath(new URL('../../../package.json', import.meta.url)),
);
