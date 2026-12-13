import type { Equation } from '../../../types/equation';
import type { EquationReadIndex } from './equationReadIndex';
import { visitAncestorReaders } from './visitAncestorReaders';
import { visitArrayPositions } from './visitArrayPositions';
import { visitDescendantReaders } from './visitDescendantReaders';

/**
 * Expand the indexed readers of one writer's output and auxiliary effects.
 * @param index - Exact fact occurrences from the current layout
 * @param writer - Bound occurrence that may change the facts
 * @param ordinal - Original occurrence ordinal for the gate strategy self exclusion
 * @param replacements - Raw targets where a different node type can replace the supplier
 * @param listener - Receives affected reader ordinals, possibly more than once; a flag reaches none,
 * since it is a sink that no declaration reads
 */
export function collectWriterReaders(
  index: EquationReadIndex,
  writer: Equation,
  ordinal: number,
  replacements: ReadonlySet<string>,
  listener: (reader: number) => void,
): void {
  if (writer.kind === 'flag') return;
  const outputTargets =
    writer.kind === 'gate' ? writer.readingTargets : writer.targets;
  for (const target of outputTargets) {
    visitAncestorReaders(index.published, target, true, listener);
    visitDescendantReaders(
      index.published,
      index.publishedPointers,
      target,
      listener,
    );
    visitDescendantReaders(
      index.inherited,
      index.inheritedPointers,
      target,
      listener,
    );
    if (writer.kind === 'gate')
      for (const reader of index.inherited.get(target) ?? []) listener(reader);
    const canChangeExactRaw =
      writer.kind === 'derived' ||
      writer.rawTargets.has(target) ||
      replacements.has(target);
    if (canChangeExactRaw)
      for (const reader of index.raw.get(target) ?? []) listener(reader);
    if (
      canChangeExactRaw ||
      (writer.kind === 'gate' &&
        (writer.typeTargets.has(target) || writer.strategyTargets?.has(target)))
    )
      visitDescendantReaders(index.raw, index.rawPointers, target, listener);
    if (writer.kind === 'gate') {
      if (replacements.has(target))
        visitAncestorReaders(index.subtreeRaw, target, true, listener);
      else if (writer.rawTargets.has(target))
        for (const reader of index.subtreeRaw.get(target) ?? []) listener(reader);
      if (canChangeExactRaw || writer.typeTargets.has(target) ||
        writer.strategyTargets?.has(target))
        visitDescendantReaders(index.subtreeRaw, index.subtreeRawPointers, target, listener);
    }
    visitArrayPositions(target, index.suffixes, (host, position) => {
      for (const incidence of index.suffixes.get(host) ?? []) {
        if (incidence.position > position) break;
        listener(incidence.reader);
      }
    });
  }
  if (writer.kind === 'gate') {
    for (const target of writer.defaultTargets)
      for (const reader of index.defaults.get(target) ?? []) listener(reader);
    for (const target of writer.typeTargets) {
      for (const reader of index.initial.get(target) ?? []) listener(reader);
      visitDescendantReaders(
        index.initial,
        index.initialPointers,
        target,
        listener,
      );
    }
    const visitStrategyReader = (reader: number) => {
      if (reader !== ordinal) listener(reader);
    };
    for (const target of writer.strategyTargets ?? []) {
      for (const reader of index.strategy.get(target) ?? [])
        visitStrategyReader(reader);
      visitDescendantReaders(
        index.strategy,
        index.strategyPointers,
        target,
        visitStrategyReader,
      );
      visitDescendantReaders(
        index.initial,
        index.initialPointers,
        target,
        listener,
      );
    }
  }
  for (const reader of index.admission.get(writer.rule.key) ?? [])
    listener(reader);
}
