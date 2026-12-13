import { CELL } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import type { Graph } from '../../types/graph';
import { markRebind } from './markRebind';

/**
 * Rule P1a, R2: the position cells of a new instance are created unbound and marked at level 0, so the next flush
 * resolves, registers and enqueues each one.
 * @param form - The form; marks cells through `markRebind`.
 * @param T - The instantiated template.
 * @param map - The instance map from local coordinates to occurrence ids.
 */
export function markCreatedCells(form: Form, T: Graph, map: number[]): void {
  for (let i = 0; i < T.count; i++) if (T.kind[i] === CELL) markRebind(form, map[i], 0);
}
