import type { State } from '../../../types/state';
import { placeChild } from '../placeChild';

/** Apply a declared projection before placing the child under its parent. */
export function placeProjectedChild(project: (value: unknown) => unknown, state: State, child: number, read?: (child: number) => unknown): unknown {
  return placeChild(state, child, (id) => {
    const value = read ? read(id) : state.solved[id];
    return project(value) ?? value;
  });
}
