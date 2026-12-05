import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { FieldPath } from '../../../../../types/address';
import type { SolveInput } from '../../../../../types/solve';
import { visitAncestorReaders } from '../../equationDependencies/visitAncestorReaders';
import { visitArrayPositions } from '../../equationDependencies/visitArrayPositions';
import { visitDescendantReaders } from '../../equationDependencies/visitDescendantReaders';
import type { LayoutRelation } from '../relations/layoutRelation';

/**
 * Resolve incoming checkpoint edits to the registered readers they may reach.
 * @param input - Source, key and layout provenance with the preceding checkpoint
 * @param graph - The still-installed bound relation
 * @param isContextChanged - Whether the current context differs from the checkpoint token
 * @returns Reached stable reader ids, or absence when the incoming scope is ambiguous
 */
export function seedChangedReaders(
  input: SolveInput,
  graph: LayoutRelation,
  isContextChanged = false,
): ReadonlySet<number> | undefined {
  const { canonicalBindings: seed } = input;
  const previous = seed?.previous;
  if (!seed || !previous || seed.isModeChanged || input.load ||
    input.strategyOpenings?.size || input.terminalSources?.size)
    return undefined;

  const reached = new Set<number>();
  const { index } = graph;
  const visit = (reader: number) => reached.add(reader);
  if (isContextChanged)
    for (const reader of index.context.get('') ?? []) visit(reader);
  const markPath = (path: FieldPath) => {
    const pointer = joinPointer(path.map(String));
    visitAncestorReaders(index.published, pointer, true, visit);
    visitDescendantReaders(index.published, index.publishedPointers, pointer, visit);
    visitAncestorReaders(index.raw, pointer, true, visit);
    visitDescendantReaders(index.raw, index.rawPointers, pointer, visit);
    visitAncestorReaders(index.inherited, pointer, true, visit);
    visitDescendantReaders(index.inherited, index.inheritedPointers, pointer, visit);
    visitArrayPositions(pointer, index.suffixes, (host, position) => {
      for (const incidence of index.suffixes.get(host) ?? []) {
        if (incidence.position > position) break;
        reached.add(incidence.reader);
      }
    });
  };
  for (const path of input.invalidatedAncestors) markPath(path);
  // A saturated set cannot certify unchanged reads for any installed occurrence.
  if (reached.size >= graph.readerIds.length && graph.readerIds.every((reader) => reached.has(reader)))
    return reached;

  for (const [slot, source] of seed.edits) {
    if (source) {
      markPath(source.path);
      continue;
    }
    const instance = previous.instancesBySlot?.get(slot);
    const path = instance === undefined ? undefined : previous.fields.get(instance)?.path;
    if (!path) return undefined;
    markPath(path);
  }
  for (const instance of seed.keyEdits?.keys() ?? []) {
    const path = previous.fields.get(instance)?.path;
    if (path) markPath(path);
    else return undefined;
  }
  return reached;
}
