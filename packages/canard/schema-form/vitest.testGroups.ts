// Imported by vite.config.ts; SCHEMA_FORM_TEST_GROUP, set by the package.json test:<group> scripts,
// narrows every project to one group. The word before `.test` in a file name names its group
// (name.workload.test.ts); a file without one is a behavior test. TESTPOLICY.md at the repository
// root states what each group holds.
import { configDefaults } from 'vitest/config';

/** Groups a test file name can carry; every other test file is a behavior test. */
const NAMED_GROUPS = ['workload', 'scaling', 'limits'];

/** A project's file globs as Vitest reads them. */
export interface ProjectFiles {
  readonly include: string[];
  /** Absent: Vitest's default exclude applies. */
  readonly exclude?: string[];
}

/**
 * Narrow a project's file globs to one test group.
 * @param group - `behavior`, `workload`, `scaling` or `limits`; undefined keeps every file
 * @param files - The project's include and exclude globs
 * @returns For `behavior`, the globs with every named group excluded; for a named group, each
 *   include glob ending in `*.test.<ext>` narrowed to `*.<group>.test.<ext>`, and include entries
 *   that name one file dropped (none of them carries a group name)
 * @throws When `group` is set but names no group
 */
export const selectTestGroup = (
  group: string | undefined,
  files: ProjectFiles,
): ProjectFiles => {
  if (group === undefined || group === '') return files;
  if (group === 'behavior')
    return {
      include: files.include,
      exclude: [
        ...(files.exclude ?? configDefaults.exclude),
        `**/*.{${NAMED_GROUPS.join(',')}}.test.{ts,tsx}`,
      ],
    };
  if (!NAMED_GROUPS.includes(group))
    throw new Error(
      `SCHEMA_FORM_TEST_GROUP must be behavior, ${NAMED_GROUPS.join(', ')}, not ${group}`,
    );
  return {
    include: files.include
      .filter((glob) => /\*\.(\{spec,test\}|test)\./.test(glob))
      .map((glob) =>
        glob.replace(/\*\.(\{spec,test\}|test)\./, `*.${group}.$1.`),
      ),
    ...(files.exclude && { exclude: files.exclude }),
  };
};
