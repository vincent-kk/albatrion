import type { Form } from '../../types/form';

/**
 * Orders two occurrences by merge order: declaration order (preorder: enclosing array places, then template ids),
 * then nested item positions.
 * @param form - The mounted form; read only.
 * @param a - An occurrence id.
 * @param b - An occurrence id.
 * @returns Negative when `a` merges first, positive when `b` does, 0 when neither does.
 */
export function compareMergeOrder(form: Form, a: number, b: number): number {
  if (form.tmpl[a] === form.graph && form.tmpl[b] === form.graph) return a - b;
  const key = (x: number) => {
    const decl: number[] = [];
    const pos: number[] = [];
    for (let at = x; ; ) {
      decl.push(form.local[at]);
      const item = form.inst[at][0];
      const array = form.parent[item];
      if (array < 0) break;
      pos.push(form.pos[item]);
      at = array;
    }
    return [decl.reverse(), pos.reverse()];
  };
  const [da, pa] = key(a);
  const [db, pb] = key(b);
  for (const [u, v] of [
    [da, db],
    [pa, pb],
  ]) {
    for (let i = 0; i < Math.min(u.length, v.length); i++)
      if (u[i] !== v[i]) return u[i] - v[i];
    if (u.length !== v.length) return u.length - v.length;
  }
  return 0;
}
