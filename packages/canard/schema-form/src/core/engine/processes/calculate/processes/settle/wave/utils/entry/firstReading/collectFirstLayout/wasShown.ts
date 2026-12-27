import type { State } from '../../../../../../../structures/state/types/state';
import { readFormerLayout } from '../readFormerLayout';
import type { Arrival } from '../types/arrival';
import { findFormer } from './findFormer';

/**
 * Tell whether a field stood live at a coordinate before the input.
 * @param state - The state; read only.
 * @param arrival - What the input brought.
 * @param local - The coordinate of the field.
 * @returns Whether it was live.
 */
export function wasShown(
  state: State,
  arrival: Arrival,
  local: number,
): boolean {
  const former = findFormer(state, arrival, local);
  return former !== undefined && readFormerLayout(state, former) === true;
}
