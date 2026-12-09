import type { Blueprint } from '../../../../blueprint';
import { isCanonicalArrayIndex } from '../../../../utils/paths/isCanonicalArrayIndex';
import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { SolvedBaseline } from '../../../types/solvedState';
import type { FieldSource } from '../../../types/sourceState';
import type { WriteTarget } from '../../../types/write';
import { findTemplate } from '../../../utils/sources/findTemplate';
import { readContainerKind } from '../../../utils/sources/readContainerKind';
import { readSlotStrategy } from '../../../utils/sources/readSlotStrategy';
import { readSourceAt } from '../../../utils/sources/readSourceAt';
import { readStorageEntries } from '../../../utils/sources/readStorageEntries';

/** Resolved ancestors and target used by the source editor. */
export type ResolvedWritePath = readonly {
  /** Template proving the current address is writable. */
  readonly template: Blueprint['root'];
  /** Existing or empty raw binding. */
  readonly source: FieldSource;
  /** All authored layouts reaching this source's concrete address. */
  readonly layouts: readonly Blueprint['root'][];
}[];

/**
 * Bind a target against the working kinds and the enclosing slot's schema.
 * @param blueprint - Authored form used to recognize hidden paths
 * @param sources - Current step's source version
 * @param baseline - Step's preceding complete solution
 * @param working - Read with earlier writes overlaid
 * @param target - Token path, decoded names or current lifetime
 * @param recordAllocation - Stage any binding absent from the raw store.
 * @returns Parent-first chain, or absence if the write address is refused
 */
export function resolveWritePath(
  blueprint: Blueprint,
  sources: ReadonlyMap<string, FieldSource>,
  baseline: SolvedBaseline,
  working: (path: FieldPath) => ModelValue,
  target: WriteTarget,
  recordAllocation?: (slot: string) => void,
): ResolvedWritePath | undefined {
  const names =
    'instance' in target
      ? baseline.fields.get(target.instance)?.path
      : 'path' in target
        ? target.path
        : target.segments;
  if (!names) return undefined;
  let template = blueprint.root;
  let layouts = [template];
  let source = readSourceAt(sources, template, [], undefined, recordAllocation);
  const chain = [{ template, source, layouts }];
  for (const name of names) {
    if (readSlotStrategy(source, baseline, layouts) === 'terminal')
      return undefined;
    let token = name;
    if ('segments' in target) {
      const kind = readContainerKind(
        template,
        source,
        baseline,
        working(source.path),
      );
      if (kind === undefined) return undefined;
      const decoded = kind === 'array' ? readArrayIndex(name) : String(name);
      if (decoded === undefined) return undefined;
      token = decoded;
    }
    const path = [...source.path, token];
    const entries = readStorageEntries(layouts, token);
    const next = findTemplate(
      template,
      path,
      source.slot,
      sources,
      baseline,
      entries,
    );
    if (next === undefined) return undefined;
    template = next;
    layouts = entries.map(({ node }) => node);
    source = readSourceAt(sources, template, path, source, recordAllocation);
    chain.push({ template, source, layouts });
  }
  return chain;
}

/**
 * Decode only safe canonical integer indices under an array.
 * @param token - Typed index or decoded data name
 * @returns Valid nonnegative index, or absence for a refused name
 */
function readArrayIndex(token: string | number): number | undefined {
  if (typeof token === 'string' && !isCanonicalArrayIndex(token))
    return undefined;
  const index = Number(token);
  return Number.isSafeInteger(index) && index >= 0 && index < 2 ** 32 - 1
    ? index
    : undefined;
}
