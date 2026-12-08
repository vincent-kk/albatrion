import type { CheckpointVersion } from '../../../projection/candidate/rows/CheckpointRows';
import { readDecisionCell } from '../../../projection/candidate/registers/readDecisionCell';
import type { LayoutRelation } from '../relations/layoutRelation';
import type { openRegisterPrefix } from './openRegisterPrefix';

/**
 * Open predecessor cells by address for readers outside the invalidated relation.
 * @param prefix - Register access for this layout or its pinned initial projection
 * @param graph - Current relation and its stable identities
 * @param predecessor - Fixed row version preceding the layout
 * @param invalidated - Reader ordinals whose binding no longer has a predecessor
 * @param areHeld - Whether proposals have already been installed as sources
 * @param committed - Comparison pages at the entrance of this Solve
 */
export function inheritRegisterPrefix(
  prefix: ReturnType<typeof openRegisterPrefix>,
  graph: LayoutRelation,
  predecessor: CheckpointVersion,
  invalidated: ReadonlySet<number> | undefined,
  areHeld: boolean,
  committed: CheckpointVersion | undefined,
): void {
  const { occurrences, readerIds, readerRows } = graph;
  prefix.decisions.inherit({
    read(key) {
      const ordinal = occurrences.decisionOrdinal(key);
      if (ordinal === undefined || invalidated?.has(ordinal)) return undefined;
      const cell = readDecisionCell(predecessor.rows.read(readerRows[ordinal])?.decisions, key);
      return cell?.order ? cell : undefined;
    },
    *keys() {
      for (const members of graph.isReverseIndependent ? graph.reverseComponents : graph.components)
        for (const ordinal of members) {
          const equation = occurrences.read(ordinal);
          if (equation.kind !== 'derived') yield equation.rule.key;
        }
    },
  });
  prefix.computed.inherit({
    read(slot) {
      const address = predecessor.slots.get(slot);
      if (address === undefined) return undefined;
      const formula = predecessor.rows.read(address)?.formula;
      if (!formula?.proof) return undefined;
      const id = Math.abs(formula.proof) - 1;
      const ordinal = occurrences.ordinal(id);
      return readerIds[ordinal] === id && readerRows[ordinal] === address &&
        !invalidated?.has(ordinal) ? formula : undefined;
    },
    *keys() {
      for (const members of graph.isReverseIndependent ? graph.reverseComponents : graph.components)
        for (const ordinal of members) {
          const equation = occurrences.read(ordinal);
          if (equation.kind === 'derived') yield equation.rule.source.slot;
        }
    },
    isHeld(slot, cell) {
      if (areHeld) return true;
      const address = committed?.slots.get(slot);
      return address !== undefined && committed?.rows.read(address)?.formula === cell;
    },
  });
}
