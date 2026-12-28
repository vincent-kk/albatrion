import type { State } from '../../../../structures/state/types/state';
import type { Standing } from './standing';

/** Combines the proposal for a field with what is protected at and below it (`protectValue`). */
export type Protect = (
  state: State,
  id: number,
  value: unknown,
  standing: Standing,
) => unknown;
