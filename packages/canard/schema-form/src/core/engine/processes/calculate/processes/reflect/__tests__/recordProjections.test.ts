import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { expect, it } from 'vitest';

/**
 * Settlement steps that compute from the settlement state and never from a published record. `collect` is left out: it
 * compares the calculator's own readings, whose `extras` is not the member of a record.
 */
const STEPS = ['operate', 'wave', 'commit'] as const;

/**
 * Members that only publication writes for readers outside settlement: the record's
 * installed `source`, `extras` and `__itemCount__`, its selected declaration ids, and the
 * runtime copies `context` and `loadBaseline`. A record is reached through its type, its
 * runtime, its root or its children map, so those reaches are refused as well.
 */
const RECORD_READS = [
  /\bFieldNodeRecord\b/,
  /\.runtime\b/,
  /\.rootNode\b/,
  /\.__childrenByName__\b/,
  /\.__itemCount__\b/,
  /\.extras\b/,
  /__selectedDeclarationIds__/,
  /\bloadBaseline\b/,
] as const;

/**
 * List the product source files of one settlement step.
 * @param directory - Absolute step directory
 * @returns Absolute paths of its TypeScript files outside verification organs
 */
const listProductFiles = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory())
      return entry.name === '__tests__' ? [] : listProductFiles(path);
    return entry.name.endsWith('.ts') ? [path] : [];
  });

it('keeps published record copies out of the inputs of every settlement step', () => {
  const settle = join(__dirname, '..', '..', 'settle');
  const reads = STEPS.flatMap((step) => {
    const files = listProductFiles(join(settle, step));
    expect(files.length, step).toBeGreaterThan(0);
    return files.flatMap((file) => {
      const text = readFileSync(file, 'utf8');
      return RECORD_READS.filter((pattern) => pattern.test(text)).map(
        (pattern) => `${relative(settle, file)} ${pattern.source}`,
      );
    });
  });
  expect(reads).toEqual([]);
});
