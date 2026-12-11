import type { Form } from '../../types/form';

/**
 * Find the live child of an object occurrence under a declared name; several template children may share a name
 * (alternative branches) and at most the first live one answers.
 * @param form - The form; reads the template's name index, the instance map and liveness.
 * @param id - A live object occurrence id.
 * @param key - A child name as declared in the object's template.
 * @returns The child's occurrence id, or -1 when the name is undeclared or no child of that name is live.
 */
export function findLiveChild(form: Form, id: number, key: string): number {
  const list = form.tmpl[id].childByKey[form.local[id]]!.get(key);
  if (list === undefined) return -1;
  const m = form.inst[id];
  for (let i = 0; i < list.length; i++)
    if (form.live[m[list[i]]]) return m[list[i]];
  return -1;
}
