import { CELL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';
import type { Graph } from '../../../../structures/graph/types/graph';
import { markRebind } from './markRebind';

/**
 * Rule P1a, R2: the position cells of a new instance are created unbound and marked at level 0, so the next flush
 * resolves, registers and enqueues each one.
 * @param form - The form; marks cells through `markRebind`.
 * @param graph - The instantiated template.
 * @param map - The instance map from local coordinates to occurrence ids.
 */
export function markCreatedCells(form: Form, graph: Graph, map: number[]): void {
  for (let templateOccurrence = 0; templateOccurrence < graph.count; templateOccurrence++) if (graph.kind[templateOccurrence] === CELL) markRebind(form, map[templateOccurrence], 0);
}
