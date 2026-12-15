import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Commit archive paths are relative to the monorepo root. */
export const packagePath = 'packages/canard/schema-form';
/** Resolve the checkout from this file independently of the caller's cwd. */
export const repository = fileURLToPath(
  new URL('../../../../../../', import.meta.url),
);
/** Keep extracted checkouts, caches, and unpublished records outside the repository. */
export const cache = resolve(homedir(), 'Library/Caches/albatrion-speed/v1');
