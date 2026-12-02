import type { FieldPath, InstanceId } from '../../../types/address';
import type { FieldMemory } from '../../../types/fieldMemory';
import type { SettlementState } from '../../../types/settlementState';
import type { LineageCounts, SolveResult } from '../../../types/solve';
import type { SourceCandidate } from '../../../types/sourceCandidate';
import type { FieldSource } from '../../../types/sourceState';
import type { AppliedWrite } from '../../../types/writeStep';
import { EMPTY_FIELD_MEMORY } from '../../../utils/modelState/emptyFieldMemory';
import type { StoreOverlay } from '../../../utils/sources/StoreOverlay';
import { installRawSource } from '../../../utils/sources/installRawSource';
import { readStorageTemplates } from '../../../utils/sources/readStorageTemplates';
import { readCausalLineage } from '../budget/readCausalLineage';
import { installSelectedSource } from './installSelectedSource';

/**
 * Install only the advances the completed Solve returned.
 * @param state - Analysis and mounted configuration
 * @param result - Completed solution with ordered allocation and derived effects
 * @param sources - Writable version to advance after Solve returns
 * @param memory - Working derived and interaction memories
 * @param lineage - Counts of the operation's occurrences
 * @param inheritedLineage - Counts inherited when each lifetime was created
 * @param candidates - Displaced source candidates in this operation
 * @param writes - Causes that supplied the previous step
 * @param recordSourceWrite - Collect addresses where the Solve installs derived values
 * @returns Slot bindings indexed only for the advances handed back by Solve
 */
export function establishSolve(
  state: SettlementState,
  result: Extract<SolveResult, { kind: 'solved' }>,
  sources: StoreOverlay<string, FieldSource>,
  memory: StoreOverlay<InstanceId, FieldMemory>,
  lineage: Map<InstanceId, LineageCounts>,
  inheritedLineage: Map<InstanceId, LineageCounts>,
  candidates: Map<
    string,
    Map<NonNullable<FieldSource['nodeType']>, SourceCandidate>
  >,
  writes: readonly AppliedWrite[],
  recordSourceWrite?: (path: FieldPath) => void,
): void {
  for (const { source } of result.view.strategyOpenings ?? [])
    installRawSource(
      {
        sources,
        baseline: result.view,
        useSelectedStrategy: state.blueprint.useSelectedStrategy,
        mode: 'replace',
      },
      state.blueprint.nodes[source.template],
      source,
      source.value,
      undefined,
      readStorageTemplates(state.blueprint.root, source.path),
    );
  for (const advance of result.lineageAdvances) {
    if (advance.kind === 'charged') {
      const { instance, declaration } = advance.demand;
      const current = new Map(lineage.get(instance));
      current.set(
        declaration,
        Math.max(current.get(declaration) ?? 0, advance.count),
      );
      lineage.set(instance, current);
      continue;
    }
    if (advance.kind === 'selected') {
      sources.set(advance.source.slot, advance.source);
      continue;
    }
    if (advance.kind === 'transition') {
      installSelectedSource(
        state.blueprint,
        sources,
        candidates,
        advance.change,
        advance.source,
        result.view,
      );
      continue;
    }
    const { source, demands, writeOrdinals, replaces } = advance.instance;
    const supplied = sources.get(source.slot);
    sources.set(
      source.slot,
      supplied
        ? {
            ...supplied,
            instance: source.instance,
            parent: source.parent,
            nodeType: source.nodeType,
            template: source.template,
          }
        : source,
    );
    const inherited = new Map<string, number>();
    const causes = [
      replaces === undefined ? undefined : lineage.get(replaces),
      ...demands.map((rule) =>
        readCausalLineage(lineage, inheritedLineage, rule),
      ),
      ...writeOrdinals.map((index) => writes[index]?.inheritedCounts),
    ];
    for (const counts of causes)
      for (const [declaration, count] of counts ?? [])
        if (count > (inherited.get(declaration) ?? 0))
          inherited.set(declaration, count);
    if (inherited.size > 0) {
      lineage.set(source.instance, inherited);
      inheritedLineage.set(source.instance, inherited);
    }
  }
  for (const advance of result.derivedAdvance) {
    const { instance, key, value } = advance;
    const previous = memory.get(instance) ?? EMPTY_FIELD_MEMORY;
    if (key !== undefined || previous.derivedKey !== undefined)
      memory.set(instance, { ...previous, derivedKey: key });
    if (!('value' in advance)) continue;
    const field = result.view.fields.get(instance);
    if (!field) continue;
    const source =
      field.slot === undefined ? undefined : sources.get(field.slot);
    const template = source && state.blueprint.nodes[source.template];
    const host =
      field.parent === undefined
        ? undefined
        : result.view.fields.get(field.parent);
    if (template && source)
      installRawSource(
        {
          sources,
          baseline: result.view,
          useSelectedStrategy: state.blueprint.useSelectedStrategy,
          mode: 'replace',
          recordSourceWrite,
        },
        template,
        source,
        value,
        host && state.blueprint.nodes[host.template],
        readStorageTemplates(state.blueprint.root, source.path),
      );
  }
}
