import type { FormReading } from '../../../types/formReading';
import { resolveLiveItem } from '../../selections/resolveLiveItem';
import { placeChild } from '../placeChild';
import { placeOwnRow } from './placeOwnRow';

/** Place the value of the layout an address shows now (`placeChild`), or the one its array holds there. */
export function placeSelectedChild(state: FormReading, child: number, read?: (child: number) => unknown): unknown {
  const field = resolveLiveItem(state, child);
  return !state.live[field] && state.ownRows[state.slot[field]]
    ? placeOwnRow(state, field)
    : placeChild(state, field, read);
}
