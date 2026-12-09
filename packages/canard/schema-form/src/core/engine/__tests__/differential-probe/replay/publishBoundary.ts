import { renameSync, writeFileSync } from 'node:fs';

import type { ReportBoundary } from './limits';

/**
 * Create a reporter that publishes each boundary before it can block.
 * @param progressFile - Parent-owned file inside this replay's temporary directory.
 * @returns Reporter and cleanup for the last active boundary.
 */
export function publishBoundary(progressFile: string) {
  const writing = progressFile + '.next';
  const publish = (contents: string) => {
    writeFileSync(writing, contents);
    renameSync(writing, progressFile);
  };
  const report: ReportBoundary = (form, operation, phase) =>
    publish(`${Date.now()}\n${form}, operation ${operation} (${phase})`);
  return { report, clear: () => publish('') };
}
