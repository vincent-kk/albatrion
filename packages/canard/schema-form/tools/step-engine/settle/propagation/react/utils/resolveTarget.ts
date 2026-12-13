import { ARRAY, OBJECT } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { readPath } from '../../utils/address/readPath';
import { refuseUnsupported } from '../../utils/errors/refuseUnsupported';

/**
 * Resolves an address returned by an injection, relative to the firing field (MODEL line 268); '..' stops at the
 * root and a leading '/' starts from the root. Of several instances of one key the live one is taken.
 * @param form - The mounted form; read only.
 * @param from - The firing field's occurrence id.
 * @param address - A JSON-pointer-like path with '~0' and '~1' escapes.
 * @returns The occurrence id of a declared field, or -1 when the path leaves the declared fields.
 * @throws "unsupported: ..." via refuseUnsupported when the path names a missing or non-index array position.
 */
export function resolveTarget(
  form: Form,
  from: number,
  address: string,
): number {
  const segments = address.startsWith('/')
    ? []
    : readPath(form, from).split('/').slice(1);
  for (const raw of address.split('/')) {
    if (raw === '' || raw === '.') continue;
    if (raw === '..') segments.pop();
    else segments.push(raw.replace(/~1/g, '/').replace(/~0/g, '~'));
  }
  let id = 0;
  for (const segment of segments) {
    const kind = form.kind[id];
    if (kind === OBJECT) {
      const list = form.tmpl[id].childByKey[form.local[id]]!.get(segment);
      if (list === undefined) return -1;
      const m = form.inst[id];
      let next = m[list[0]];
      for (const c of list) if (form.live[m[c]]) next = m[c];
      id = next;
    } else if (kind === ARRAY) {
      const next = form.items[id]![Number(segment)];
      if (next === undefined || String(Number(segment)) !== segment)
        refuseUnsupported(`injectTo into a missing position ${address}`);
      id = next;
    } else return -1;
  }
  return id;
}
