import type { FieldPath } from '../../types/address';
import type { SourceEditor } from '../../types/sourceInstall';
import type { FieldSource } from '../../types/sourceState';
import { isWithinPath } from './isWithinPath';
import { sourceSlot } from './sourceSlot';

/**
 * Move a list position's source and every retained fold while preserving instance ownership.
 * @param sources - Working version scoped to the caller step
 * @param host - List source before applying changed positions
 * @param positions - Old to new indices for survivors
 */
export function moveArraySources(
  sources: SourceEditor,
  host: FieldSource,
  positions: ReadonlyMap<number, number>,
): void {
  const prefix = host.path.length;
  const originals = [...sources.values()]
    .filter(
      (source) =>
        source.path.length > prefix &&
        isWithinPath(host.path, source.path) &&
        typeof source.path[prefix] === 'number' &&
        source.slot.startsWith(`${host.slot}/`),
    )
    .sort((left, right) => left.path.length - right.path.length);
  const replacements = new Map<string, FieldSource>();
  for (const source of originals) {
    const position = source.path[prefix];
    if (typeof position !== 'number') continue;
    const next = positions.get(position);
    if (next === position) continue;
    sources.set(source.slot, undefined);
    if (next === undefined) continue;
    const path: FieldPath = [
      ...host.path,
      next,
      ...source.path.slice(prefix + 1),
    ];
    const parent = source.parentSlot && replacements.get(source.parentSlot);
    const parentSlot = parent ? parent.slot : source.parentSlot;
    const slot = sourceSlot(path, source.template, parentSlot);
    replacements.set(source.slot, { ...source, path, slot, parentSlot });
  }
  for (const source of replacements.values()) sources.set(source.slot, source);
}
