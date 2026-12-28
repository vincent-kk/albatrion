import type { State } from '../../../../structures/state/types/state';
import type { Connection } from '../constants/connection';
import type { Proposal } from './proposal';

/** Combines the proposal for a field with what is protected at and below it (`protectValue`). */
export type Protect = (
  state: State,
  id: number,
  value: unknown,
  fresh: Proposal['fresh'] | undefined,
  connection: Connection,
) => unknown;
