import type { FormReading } from '../../../types/formReading';
import { readSelection } from '../../selections/readSelection';
import { readAs } from '../../values/readAs';
import { readUngiven } from './readUngiven';

/** Apply the acceptance mask of the attached declaration, falling back to the fixed layout's mask. */
export function readSelectedAccepted(state: FormReading, id: number, value: unknown): unknown {
  const mask = readSelection(state, id)?.accept ?? state.acceptAt[id];
  return value === undefined
    ? readUngiven(state, id, mask)
    : readAs(mask, value);
}
