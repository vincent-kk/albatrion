import type { FieldPath } from '../../../types/address';
import type { SourceEditor } from '../../../types/sourceInstall';
import type { FieldSource } from '../../../types/sourceState';
import { isWithinPath } from '../../../utils/readings/isWithinPath';
import { sourceSlot } from '../../../utils/sources/sourceSlot';

/** A position's destination and the template identities admitted there. */
export interface ArraySourceMove {
  /** Concrete destination index after the edit. */
  readonly index: number;
  /** Which item bindings may travel to that slot with their current lifetimes. */
  readonly templates: ReadonlySet<number>;
}

/**
 * Move a list position's source and every retained fold while preserving instance ownership.
 * @param sources - Working version scoped to the caller step
 * @param host - List source before applying changed positions
 * @param positions - Old to new indices for survivors
 */
export function moveArraySources(
  sources: SourceEditor,
  host: FieldSource,
  positions: ReadonlyMap<number, ArraySourceMove>,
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
  const discarded = new Set<string>();
  for (const source of originals) {
    const position = source.path[prefix];
    if (typeof position !== 'number') continue;
    const move = positions.get(position);
    if (move?.index === position) continue;
    sources.set(source.slot, undefined);
    if (
      move === undefined ||
      (source.parentSlot === host.slot &&
        !move.templates.has(source.template)) ||
      (source.parentSlot !== undefined && discarded.has(source.parentSlot))
    ) {
      discarded.add(source.slot);
      continue;
    }
    const path: FieldPath = [
      ...host.path,
      move.index,
      ...source.path.slice(prefix + 1),
    ];
    const parent = source.parentSlot && replacements.get(source.parentSlot);
    const parentSlot = parent ? parent.slot : source.parentSlot;
    const slot = sourceSlot(path, source.template, parentSlot);
    replacements.set(source.slot, { ...source, path, slot, parentSlot });
  }
  for (const source of replacements.values()) sources.set(source.slot, source);
}
