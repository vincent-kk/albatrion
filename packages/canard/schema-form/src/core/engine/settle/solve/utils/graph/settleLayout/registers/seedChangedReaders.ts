import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { FieldPath } from '../../../../../types/address';
import type { SolveInput } from '../../../../../types/solve';
import { GateProofField } from '../../../../types/checkpointRegister';
import type { CheckpointVersion } from '../../../projection/candidate/rows/CheckpointRows';
import { visitAncestorReaders } from '../../equationDependencies/visitAncestorReaders';
import { visitArrayPositions } from '../../equationDependencies/visitArrayPositions';
import { visitDescendantReaders } from '../../equationDependencies/visitDescendantReaders';
import type { LayoutRelation } from '../relations/layoutRelation';
import { hasInstalledFormulaRetry } from './hasInstalledFormulaRetry';
import { sameIdentityContainer } from '../../../identity/sameIdentityContainer';

/**
 * Resolve incoming checkpoint edits to the registered readers they may reach.
 * @param input - Source, key and layout provenance with the preceding checkpoint
 * @param graph - The still-installed bound relation
 * @param isContextChanged - Whether the current context differs from the checkpoint token
 * @param checkpoint - Selected geometry for looking up departed source addresses
 * @returns Reached stable reader ids, or absence when the incoming scope is ambiguous
 */
export function seedChangedReaders(
  input: SolveInput,
  graph: LayoutRelation,
  isContextChanged = false,
  checkpoint?: CheckpointVersion,
): ReadonlySet<number> | undefined {
  const { canonicalBindings: seed } = input;
  const previous = seed?.previous;
  if (!seed || (!previous && !checkpoint) || seed.isModeChanged ||
    input.strategyOpenings?.size || input.terminalSources?.size)
    return undefined;

  const reached = new Set<number>();
  const { index } = graph;
  const visit = (reader: number) => reached.add(reader);
  if (isContextChanged)
    for (const reader of index.context.get('') ?? []) visit(reader);
  const marked = new Set<string>();
  const markPath = (path: FieldPath, installedReader?: number) => {
    const pointer = joinPointer(path.map(String));
    if (marked.has(pointer)) return;
    if (installedReader === undefined) marked.add(pointer);
    const reach = installedReader === undefined ? visit : (reader: number) => {
      if (reader !== installedReader) visit(reader);
    };
    visitAncestorReaders(index.published, pointer, true, reach);
    visitDescendantReaders(index.published, index.publishedPointers, pointer, reach);
    visitAncestorReaders(index.raw, pointer, true, reach);
    visitDescendantReaders(index.raw, index.rawPointers, pointer, reach);
    visitAncestorReaders(index.inherited, pointer, true, reach);
    visitDescendantReaders(index.inherited, index.inheritedPointers, pointer, reach);
    visitArrayPositions(pointer, index.suffixes, (host, position) => {
      for (const incidence of index.suffixes.get(host) ?? []) {
        if (incidence.position > position) break;
        reach(incidence.reader);
      }
    });
  };
  for (const path of input.invalidatedAncestors) markPath(path);
  for (const path of input.load?.scopes ?? []) markPath(path);
  // A saturated set cannot certify unchanged reads for any installed occurrence.
  if (reached.size >= graph.readerIds.length && graph.readerIds.every((reader) => reached.has(reader)))
    return reached;

  for (const edits of [seed.installedEdits, seed.edits])
    for (const [slot, source] of edits ?? []) {
      const address = checkpoint?.slots.get(slot);
      const row = address === undefined ? undefined : checkpoint?.rows.read(address);
      const previousPath = row?.address.path;
      const decisions = row?.decisions;
      if (decisions) {
        const cells = 'key' in decisions ? [[decisions.key, decisions.cell] as const] : decisions;
        for (const [key, { proof }] of cells) {
          if (!proof || (
            (proof[GateProofField.HostInstance] ?? row.reading?.instance) === source?.instance &&
            (row.source?.template ?? proof[GateProofField.HostTemplate]) === source?.template
          )) continue;
          const ordinal = graph.occurrences.gateOrdinal(key);
          if (ordinal !== undefined) visit(graph.readerIds[ordinal]);
        }
      }
      if (previousPath && !sameIdentityContainer(previousPath, source?.path)) markPath(previousPath);
      if (source) {
        const id = row?.formula?.compoundReadAuthority ? Math.abs(row.formula.proof) - 1 : undefined;
        const installedReader = edits === seed.installedEdits && id !== undefined && checkpoint &&
          sameIdentityContainer(source.path, previousPath) && hasInstalledFormulaRetry(input, graph, graph.occurrences.ordinal(id), checkpoint)
          ? id : undefined;
        markPath(source.path, installedReader);
        continue;
      }
      if (previousPath) continue;
      const instance = previous?.instancesBySlot?.get(slot);
      const path = instance === undefined ? undefined : previous?.fields.get(instance)?.path;
      if (!path) return undefined;
      markPath(path);
    }
  for (const instance of seed.keyEdits?.keys() ?? []) {
    const address = checkpoint?.live.read(instance);
    const path = previous?.fields.get(instance)?.path ??
      (address === undefined ? undefined : checkpoint?.rows.read(address)?.address.path);
    if (path) markPath(path);
    else return undefined;
  }
  return reached;
}
