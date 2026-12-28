import type { FormReading } from '../../../types/formReading';
import { resolveLiveItem } from '../../selections/resolveLiveItem';
import { placeChild } from '../placeChild';

/** Place the value of the layout an address shows now (`placeChild`). */
export function placeSelectedChild(state: FormReading, child: number, read?: (child: number) => unknown): unknown {
  return placeChild(state, resolveLiveItem(state, child), read);
}
