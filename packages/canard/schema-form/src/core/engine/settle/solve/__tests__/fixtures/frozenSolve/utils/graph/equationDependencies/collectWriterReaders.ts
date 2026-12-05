// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { Equation } from '../../../../../../types/equation';
import type { EquationReadIndex } from './equationReadIndex';
import { isAtOrBelow } from '../../selection/isAtOrBelow';
import { visitAncestorReaders } from './visitAncestorReaders';
import { visitArrayPositions } from './visitArrayPositions';
import { visitDescendantReaders } from './visitDescendantReaders';

/**
 * Expand the indexed readers of one writer's output and auxiliary effects.
 * @param index - Exact fact occurrences from the current layout
 * @param writer - Bound occurrence that may change the facts
 * @param ordinal - Original occurrence ordinal for the gate strategy self exclusion
 * @param replacements - Raw targets where a different node type can replace the supplier
 * @param listener - Receives affected reader ordinals, possibly more than once
 */
export function collectWriterReaders(
  index: EquationReadIndex,
  writer: Equation,
  ordinal: number,
  replacements: ReadonlySet<string>,
  listener: (reader: number) => void,
): void {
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
    if (writer.kind === 'gate')
      for (const [host, readers] of index.stored) {
        const changesSupplier = replacements.has(target);
        const changesAdmission = writer.rawTargets.has(target) ||
          writer.typeTargets.has(target) || writer.strategyTargets?.has(target);
        if ((changesSupplier && isAtOrBelow(host, target)) ||
          (host === target
            ? writer.rawTargets.has(target)
            : (changesSupplier || changesAdmission) && isAtOrBelow(target, host)))
          for (const reader of readers) listener(reader);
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
