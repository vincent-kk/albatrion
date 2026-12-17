import type { Form } from '../../../types/form';
import { placeChild } from '../placeChild';

/** Apply a declared projection before placing the child under its parent. */
export function placeProjectedChild(project: (value: unknown) => unknown, form: Form, child: number, read?: (child: number) => unknown): unknown {
  return placeChild(form, child, (id) => {
    const value = read ? read(id) : form.solved[id];
    return project(value) ?? value;
  });
}
