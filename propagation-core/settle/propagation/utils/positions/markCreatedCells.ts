import { CELL } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import type { Graph } from '../../types/graph';
import { markRebind } from './markRebind';

/**
 * Rule P1a, R2: the position cells of a new instance are created unbound and marked at level 0, so the next flush
 * resolves, registers and enqueues each one.
 * @param form - The form; marks cells through `markRebind`.
 * @param T - The instantiated template.
 * @param base - The occurrence id of the instance's local index 0.
 */
export function markCreatedCells(form: Form, T: Graph, base: number): void {
  for (let i = 0; i < T.count; i++) if (T.kind[i] === CELL) markRebind(form, base + i, 0);
}
