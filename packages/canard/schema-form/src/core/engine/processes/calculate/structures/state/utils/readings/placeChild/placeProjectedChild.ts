import type { FormReading } from '../../../types/formReading';
import { placeChild } from '../placeChild';

/** Apply a declared projection before placing the child under its parent. */
export function placeProjectedChild(project: (value: unknown) => unknown, state: FormReading, child: number, read?: (child: number) => unknown): unknown {
  return placeChild(state, child, (id) => {
    const value = read ? read(id) : state.solved[id];
    return project(value) ?? value;
  });
}
